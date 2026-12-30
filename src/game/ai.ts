import { getCard } from './cards.ts'
import { applyAction, legalActions, targetHealth, targetMaxHealth, unitCard } from './engine.ts'
import type { Action, Match } from './engine.ts'

function score(state: Match, action: Action): number {
  const pilot = state.sides[state.active]
  switch (action.kind) {
    case 'end':
      return 0
    case 'deploy': {
      const card = getCard(pilot.hand[action.hand]!)
      return card.kind === 'unit' ? 5 + card.attack + card.health / 3 + Number(!!card.guard) : 0
    }
    case 'cast': {
      const card = getCard(pilot.hand[action.hand]!)
      if (card.kind !== 'tactic') return 0
      const { effect } = card
      if (effect.kind === 'draw') return pilot.deck.length >= effect.amount ? 4 : 0
      if (!action.target) return 0
      const health = targetHealth(state, action.target)
      if (effect.kind === 'repair') {
        return Math.min(effect.amount, targetMaxHealth(state, action.target) - health) * (health <= 4 ? 2 : 1)
      }
      if (health <= effect.amount) return action.target.slot === null ? 100 : 13
      return action.target.slot === null ? 5 : 3
    }
    case 'attack': {
      const attacker = pilot.board[action.slot]!
      const { attack } = unitCard(attacker)
      const health = targetHealth(state, action.target)
      if (action.target.slot === null) return health <= attack ? 100 : 8 + attack
      const defender = state.sides[action.target.side].board[action.target.slot]!
      const survives = attacker.health > unitCard(defender).attack
      if (health <= attack) return survives ? 18 : 9
      return survives ? 7 : 2
    }
  }
}

const WIN_SEARCH_DEPTH = 3
const WIN_SEARCH_NODES = 256

// Only public board information and the acting side's hand enter the search key.
function positionKey(state: Match): string {
  const own = state.sides[state.active]
  const other = state.sides[state.active === 'player' ? 'opponent' : 'player']
  const units = (board: typeof own.board) => board.map((unit) => unit ? [unit.card, unit.health, unit.ready] : null)
  return JSON.stringify([own.energy, own.health, own.hand, units(own.board), other.health, units(other.board)])
}

function winningAction(state: Match): Action | null {
  if (state.winner) return null
  const side = state.active
  const enemy = side === 'player' ? 'opponent' : 'player'
  const own = state.sides[side]
  const opposing = state.sides[enemy]
  // Deployments cannot attack this turn and draw effects would reveal hidden cards.
  const potential = own.board.reduce((total, unit) => total + (unit?.ready ? unitCard(unit).attack : 0), 0)
    + own.hand.reduce((total, id) => {
      const card = getCard(id)
      return total + (card.kind === 'tactic' && card.effect.kind === 'damage' && card.cost <= own.energy ? card.effect.amount : 0)
    }, 0)
  if (potential < opposing.health) return null

  const queue: { state: Match; first: Action | null; depth: number }[] = [{ state, first: null, depth: 0 }]
  const visited = new Set([positionKey(state)])
  let nodes = 0
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index]!
    if (current.depth >= WIN_SEARCH_DEPTH) continue
    const candidates = legalActions(current.state).filter((action) => {
      if (action.kind !== 'attack' && action.kind !== 'cast') return false
      if (!action.target || action.target.side !== enemy) return false
      if (action.kind === 'cast') {
        const card = getCard(current.state.sides[side].hand[action.hand]!)
        if (card.kind !== 'tactic' || card.effect.kind !== 'damage') return false
      }
      if (action.target.slot === null) return true
      const defender = current.state.sides[enemy].board[action.target.slot]
      return Boolean(defender && unitCard(defender).guard)
    }).sort((a, b) => {
      const core = (action: Action) => (action.kind === 'attack' || action.kind === 'cast') && action.target?.slot === null
      return Number(core(b)) - Number(core(a))
    })
    const equivalent = new Set<string>()
    for (const action of candidates) {
      if (action.kind !== 'attack' && action.kind !== 'cast') continue
      const key = JSON.stringify(action.kind === 'cast'
        ? ['cast', current.state.sides[side].hand[action.hand], action.target]
        : ['attack', action.slot, action.target])
      if (equivalent.has(key)) continue
      equivalent.add(key)
      if (nodes++ >= WIN_SEARCH_NODES) return null
      const next = applyAction(current.state, action)
      if (next === current.state) continue
      const first = current.first ?? action
      if (next.winner === side) return first
      if (next.winner || current.depth + 1 >= WIN_SEARCH_DEPTH) continue
      const nextKey = positionKey(next)
      if (visited.has(nextKey)) continue
      visited.add(nextKey)
      queue.push({ state: next, first, depth: current.depth + 1 })
    }
  }
  return null
}

export function chooseAction(state: Match): Action {
  const win = winningAction(state)
  if (win) return win
  let best: Action = { kind: 'end' }
  let bestScore = 0
  for (const action of legalActions(state)) {
    const value = score(state, action)
    if (value > bestScore) {
      best = action
      bestScore = value
    }
  }
  return best
}
