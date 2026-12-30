import { applyAction, canAttackHero, enemy, getCard, legalActions, unitAttack } from './engine.ts'
import type { Action, Match, PlayerState, Side } from './engine.ts'

export type Difficulty = 'easy' | 'normal' | 'hard'

function visibleState(state: Match): Match {
  const hide = (side: Side) => ({
    ...state.sides[side],
    deck: Array<string>(state.sides[side].deck.length).fill('L06'),
    hand: side === state.active ? [...state.sides[side].hand]
      : Array<string>(state.sides[side].hand.length).fill('L06'),
  })
  return { ...state, sides: { player: hide('player'), opponent: hide('opponent') } }
}

function weaponAttack(player: PlayerState): number {
  return player.weapon ? getCard(player.weapon.card).attack ?? 0 : 0
}

function fieldValue(player: PlayerState): number {
  const weapon = weaponAttack(player) * (.6 + (player.weapon?.durability ?? 0) * .35)
  return player.board.reduce((total, unit) => {
    if (!unit) return total
    // A temporary boost cannot be used after this unit has attacked.
    const attack = unit.ready ? unitAttack(unit) : Math.min(unitAttack(unit), getCard(unit.card).attack!)
    return total + .6 + attack * 1.55 + unit.health * .8
  }, weapon)
}

// Current lethal needs ready attackers. Next-turn danger includes enemy units
// that will ready, but still respects each column and the equipped weapon.
function directDamage(state: Match, side: Side, readyOnly: boolean): number {
  const player = state.sides[side]
  const weapon = readyOnly && player.heroAttacked ? 0 : weaponAttack(player)
  return player.board.reduce((sum, unit, slot) => {
    if (!unit || (readyOnly && !unit.ready) || !canAttackHero(state, side, slot)) return sum
    return sum + unitAttack(unit)
  }, weapon)
}

function position(state: Match, side: Side): number {
  const own = state.sides[side]
  const rival = state.sides[enemy(side)]
  const incoming = directDamage(state, enemy(side), false)
  const margin = own.health - incoming
  const danger = margin <= 0 ? 30 - margin * 2 : Math.max(0, 4 - margin)
  const scenario = state.scenario ? getCard(state.scenario.card) : null
  const affinity = scenario?.affinity
  const matching = affinity ? own.hand.filter(id => {
    const card = getCard(id)
    return card.timbre === affinity && (card.kind === 'unit' || card.kind === 'spell') && card.cost >= 2
  }).length : 0
  const discounts = state.scenario?.owner === side && state.scenario.expiresOn > own.turns + 1 ? 2 : 1
  const scenarioValue = Math.min(matching, discounts - Number(own.discountUsed)) *
    (state.scenario?.owner === side ? 1.45 : 1.25)
  const pressure = directDamage(state, side, false) * .35 - incoming * .5
  return (own.health - rival.health) * 1.2 + fieldValue(own) - fieldValue(rival) - danger
    + own.hand.length * 1.1 + (own.reserve + own.energy) * .2 + scenarioValue + pressure
    + (rival.wear - own.wear) * .16
}

function isDraw(state: Match, action: Action): boolean {
  if (action.kind !== 'play') return false
  const id = state.sides[state.active].hand[action.hand]
  return id === 'L03' || id === 'F03'
}

function value(state: Match, action: Action, next: Match, side: Side, before: number): number {
  if (next.finished) return next.winner === side ? 1000 : next.winner === null ? 0 : -1000
  if (directDamage(next, side, true) >= next.sides[enemy(side)].health) return 900
  const player = next.sides[side]
  const drawn = state.sides[side].deck.length - player.deck.length
  const cycle = drawn > 0 && player.deck.length > 1 ? .65 : 0
  let forgoneAttack = 0
  if (action.kind === 'play' && action.exhaustSlot !== undefined) {
    const channel = state.sides[side].board[action.exhaustSlot]!
    forgoneAttack = unitAttack(channel) * (canAttackHero(state, side, action.exhaustSlot) ? 1.2 : .35)
  }
  return position(next, side) - before + cycle - forgoneAttack
}

// Placement, target and the unit used for Convergence are distinct choices.
function candidates(state: Match): Action[] {
  const hand = state.sides[state.active].hand
  const choices = new Map<string, Action>()
  for (const action of legalActions(state)) {
    if (action.kind === 'end') continue
    const key = JSON.stringify(action.kind === 'play'
      ? ['play', hand[action.hand], action.slot, action.target, action.exhaustSlot]
      : action)
    const previous = choices.get(key)
    // Unused Ekhon refills the reserve. Spending reserve first leaves more
    // options for units and weapons, with the same wear and end-turn balance.
    if (!previous || (action.kind === 'play' && previous.kind === 'play'
      && (action.reserveSpent ?? 0) > (previous.reserveSpent ?? 0))) choices.set(key, action)
  }
  return [...choices.values()]
}

export function chooseAction(match: Match, difficulty: Difficulty = 'normal'): Action {
  const state = visibleState(match)
  if (state.finished) return { kind: 'end' }
  const side = state.active
  const before = position(state, side)
  const options = candidates(state)
  if (directDamage(state, side, true) >= state.sides[enemy(side)].health) {
    const attack = options.find(action => action.kind === 'attack' && action.target.slot === null)
    if (attack) return attack
  }
  const ranked = options.map(action => {
    const next = applyAction(state, action)
    return { action, next, score: value(state, action, next, side, before) }
  })
    .sort((a, b) => b.score - a.score)
  let best: Action = { kind: 'end' }
  let bestScore = 0
  for (const option of ranked) {
    const { action, next } = option
    let score = option.score
    if (difficulty === 'easy' && score < 1000) {
      // Beginners favor deploying units and attacking the hero.
      if (action.kind === 'play') {
        const card = getCard(state.sides[side].hand[action.hand]!)
        if (card.kind === 'unit') score += 1.5
        else score *= .65
      } else if (action.kind === 'attack' && action.target.slot === null) score += 1
    }
    if (difficulty === 'hard' && ranked.indexOf(option) < 6 && score < 900 && !next.finished && !isDraw(state, action)) {
      const nextBefore = position(next, side)
      let continuation = 0
      // Stop at hidden draws. Reassess once the actual card is visible.
      for (const reply of candidates(next)) {
        const gain = value(next, reply, applyAction(next, reply), side, nextBefore)
        continuation = Math.max(continuation, gain)
        if (gain >= 1000) break
      }
      score += continuation * .8
    }
    if (score > bestScore) {
      bestScore = score
      best = action
    }
  }
  // Boosts expire at end of turn. Never discard a free, unopposed attack
  // just because losing the temporary attack bonus lowers the field score.
  if (best.kind === 'end') {
    return options.find(action => action.kind === 'attack' && action.target.slot === null) ?? best
  }
  return best
}
