import type { Action, Match } from './engine.ts'
import type { Side } from './cards.ts'

export type Draw = { side: Side; index: number }

export function openingDraws(match: Match): Draw[] {
  const sides = ['player', 'opponent'] as const
  return sides.flatMap((side) => match.sides[side].hand.map((_, index) => ({ side, index })))
}

export function drawnCards(before: Match, after: Match, action: Action): Draw[] {
  if (before === after || (action.kind !== 'end' && action.kind !== 'cast')) return []
  const side = action.kind === 'end' ? after.active : before.active
  const previous = before.sides[side]
  const next = after.sides[side]
  if (next.deck.length >= previous.deck.length) return []
  const removed = action.kind === 'cast' ? 1 : 0
  const added = Math.max(0, next.hand.length - previous.hand.length + removed)
  return Array.from({ length: added }, (_, offset) => ({ side, index: next.hand.length - added + offset }))
}
