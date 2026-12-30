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

export type Difficulty = 'easy' | 'normal' | 'hard'

function normalAction(state: Match): Action {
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

// A beginner opponent follows immediate priorities without looking for combinations.
function easyScore(state: Match, action: Action): number {
  const own = state.sides[state.active]
  switch (action.kind) {
    case 'end': return 0
    case 'deploy': return 5 + getCard(own.hand[action.hand]!).cost / 10
    case 'attack': {
      const health = targetHealth(state, action.target)
      const attack = unitCard(own.board[action.slot]!).attack
      if (action.target.slot === null) return health <= attack ? 20 : 6
      return health <= attack ? 5 : 2
    }
    case 'cast': {
      const card = getCard(own.hand[action.hand]!)
      if (card.kind !== 'tactic') return 0
      if (card.effect.kind === 'draw') return own.hand.length <= 4 && own.deck.length >= card.effect.amount ? 2 : 0
      if (!action.target) return 0
      const health = targetHealth(state, action.target)
      if (card.effect.kind === 'repair') return health <= 4 ? 4 : 1
      if (health <= card.effect.amount) return action.target.slot === null ? 20 : 5
      return 3
    }
  }
}

// Evaluate only visible board state. No opponent hand or deck order is inspected.
function boardValue(state: Match, side: Match['active']): number {
  const other = side === 'player' ? 'opponent' : 'player'
  const units = (board: Match['sides']['player']['board']) => board.reduce((total, unit) => {
    if (!unit) return total
    const card = unitCard(unit)
    return total + 1 + card.attack * 1.35 + unit.health * .7 + Number(!!card.guard) * 1.8 + Number(unit.ready) * .6
  }, 0)
  const own = state.sides[side]
  const enemy = state.sides[other]
  return (own.health - enemy.health) * 1.25 + units(own.board) - units(enemy.board) + own.energy * .12
}

function hardAction(state: Match): Action {
  const win = winningAction(state)
  if (win) return win
  const side = state.active
  const before = boardValue(state, side)
  let best: Action = { kind: 'end' }
  let bestValue = 0
  const seen = new Set<string>()
  for (const action of legalActions(state)) {
    if (action.kind === 'end') continue
    const own = state.sides[side]
    // Equivalent copies and empty deployment slots have the same value.
    const key = JSON.stringify(action.kind === 'deploy' ? ['deploy', own.hand[action.hand]] :
      action.kind === 'cast' ? ['cast', own.hand[action.hand], action.target] : action)
    if (seen.has(key)) continue
    seen.add(key)
    let value: number
    if (action.kind === 'cast') {
      const card = getCard(own.hand[action.hand]!)
      if (card.kind === 'tactic' && card.effect.kind === 'draw') {
        // Drawing would expose hidden cards to the evaluator. Estimate its value instead.
        value = own.hand.length <= 3 && own.deck.length >= card.effect.amount ? 3 : 0
        if (value > bestValue) { best = action; bestValue = value }
        continue
      }
    }
    const next = applyAction(state, action)
    if (next === state) continue
    if (next.winner === side) return action
    value = boardValue(next, side) - before + score(state, action) * .12
    if ('hand' in action) value -= 1.1
    if (value > bestValue) { best = action; bestValue = value }
  }
  return best
}

export function chooseAction(state: Match, difficulty: Difficulty = 'normal'): Action {
  if (difficulty === 'normal') return normalAction(state)
  if (state.winner) return { kind: 'end' }
  if (difficulty === 'hard') return hardAction(state)
  let best: Action = { kind: 'end' }
  let bestValue = 0
  for (const action of legalActions(state)) {
    const value = easyScore(state, action)
    if (value > bestValue) { best = action; bestValue = value }
  }
  return best
}
