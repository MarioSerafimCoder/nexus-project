import { applyAction, getCard, legalActions, unitAttack } from './engine.ts'
import type { Action, Match, Side, Unit } from './engine.ts'

export type Difficulty = 'easy' | 'normal' | 'hard'

const other = (side: Side): Side => side === 'player' ? 'opponent' : 'player'

function visibleState(state: Match): Match {
  const hide = (side: Side) => ({
    ...state.sides[side],
    deck: Array<string>(state.sides[side].deck.length).fill('L06'),
    hand: side === state.active ? [...state.sides[side].hand]
      : Array<string>(state.sides[side].hand.length).fill('L06'),
  })
  return { ...state, sides: { player: hide('player'), opponent: hide('opponent') } }
}

// Evaluate public field information, resource totals and the acting hand.
// Never inspect either deck's order or the opposing hand's contents.
function position(state: Match, side: Side): number {
  const own = state.sides[side]
  const enemy = state.sides[other(side)]
  const units = (board: (Unit | null)[]) => board.reduce((total, unit) => {
    if (!unit) return total
    return total + 1 + unitAttack(unit) * 1.25 + unit.health * .7 + Number(unit.ready) * .2
  }, 0)
  const weapon = own.weapon ? getCard(own.weapon.card).attack ?? 0 : 0
  const opposingWeapon = enemy.weapon ? getCard(enemy.weapon.card).attack ?? 0 : 0
  const scenario = state.scenario ? getCard(state.scenario.card) : null
  const affinity = scenario?.affinity
  const matching = affinity ? own.hand.filter(id => {
    const card = getCard(id)
    return card.timbre === affinity && (card.kind === 'unit' || card.kind === 'spell') && card.cost >= 2
  }).length : 0
  return (own.health - enemy.health) * 1.5 + units(own.board) - units(enemy.board)
    + weapon * .8 - opposingWeapon * .8
    + own.hand.length * .8 - enemy.hand.length * .8
    + own.reserve * .55 - enemy.reserve * .55 + own.energy * .2 + Math.min(matching, 2) * .65
}

function isDraw(state: Match, action: Action): boolean {
  if (action.kind !== 'play') return false
  const id = state.sides[state.active].hand[action.hand]
  return id === 'L03' || id === 'F03'
}

function value(state: Match, action: Action, side: Side, before: number): number {
  if (action.kind === 'end') return 0
  const next = applyAction(state, action)
  if (next === state) return -Infinity
  if (next.finished) return next.winner === side ? 1000 : next.winner === null ? 0 : -1000
  return position(next, side) - before
}

// Remove equivalent placement and duplicate-card choices before lookahead.
function candidates(state: Match): Action[] {
  const hand = state.sides[state.active].hand
  const seen = new Set<string>()
  return legalActions(state).filter(action => {
    if (action.kind === 'end') return false
    const key = JSON.stringify(action.kind === 'play'
      ? ['play', hand[action.hand], action.target, action.reserveSpent]
      : action)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function chooseAction(match: Match, difficulty: Difficulty = 'normal'): Action {
  const state = visibleState(match)
  if (state.finished) return { kind: 'end' }
  const side = state.active
  const before = position(state, side)
  const options = candidates(state)
  const ranked = options.map(action => ({ action, score: value(state, action, side, before) }))
    .sort((a, b) => b.score - a.score)
  let best: Action = { kind: 'end' }
  let bestScore = 0
  for (const option of ranked) {
    const { action } = option
    let score = option.score
    if (difficulty === 'easy' && score < 1000) {
      // Beginners favor deploying units and attacking the hero.
      if (action.kind === 'play') {
        const card = getCard(state.sides[side].hand[action.hand]!)
        if (card.kind === 'unit') score += 1.5
        else score *= .65
      } else if (action.kind === 'attack' && action.target.slot === null) score += 1
    }
    if (difficulty === 'hard' && ranked.indexOf(option) < 8 && score < 1000 && !isDraw(state, action)) {
      const next = applyAction(state, action)
      if (!next.finished && next.active === side) {
        const nextBefore = position(next, side)
        let continuation = 0
        // Bounded two-action search, without continuing through a hidden draw.
        const replies = candidates(next).map(reply => value(next, reply, side, nextBefore))
          .sort((a, b) => b - a).slice(0, 12)
        for (const gain of replies) {
          if (gain > continuation) continuation = gain
          if (gain >= 1000) break
        }
        score += continuation * .8
      }
    }
    if (score > bestScore) {
      bestScore = score
      best = action
    }
  }
  return best
}
