import type { Action, Match } from './game/engine.ts'

// Presentation-only identities. The engine continues to address cards by hand index.
export type HandIdentity = { cards: string[]; ids: number[]; next: number }

export function createHandIdentity(cards: string[], first = 0): HandIdentity {
  return { cards: [...cards], ids: cards.map((_, index) => first + index), next: first + cards.length }
}

export function restoreHandIdentity(value: unknown, cards: string[]): HandIdentity {
  if (value && typeof value === 'object') {
    const saved = value as Partial<HandIdentity>
    if (Array.isArray(saved.cards) && saved.cards.length === cards.length &&
      saved.cards.every((card, index) => card === cards[index]) && Array.isArray(saved.ids) &&
      saved.ids.length === cards.length && saved.ids.every((id) => Number.isSafeInteger(id) && id >= 0) &&
      new Set(saved.ids).size === saved.ids.length && Number.isSafeInteger(saved.next) &&
      saved.next! >= 0 && saved.ids.every((id) => id < saved.next!)) {
      return { cards: [...cards], ids: [...saved.ids], next: saved.next! }
    }
  }
  // Saves created before visual identities existed remain valid.
  return createHandIdentity(cards)
}

export function advanceHandIdentity(identity: HandIdentity, before: Match, after: Match, action: Action): HandIdentity {
  const previous = before.sides.player.hand
  const current = after.sides.player.hand
  const removed = before.active === 'player' && 'hand' in action ? action.hand : -1
  const retained = previous.filter((_, index) => index !== removed)
  if (identity.cards.length !== previous.length || identity.cards.some((card, index) => card !== previous[index]) ||
    current.length < retained.length || retained.some((card, index) => card !== current[index])) {
    // A future effect that replaces or shuffles the hand must not reuse the wrong identity.
    return createHandIdentity(current, identity.next)
  }
  if (removed < 0 && current.length === previous.length) return identity
  const ids = identity.ids.filter((_, index) => index !== removed)
  let next = identity.next
  while (ids.length < current.length) ids.push(next++)
  return { cards: [...current], ids, next }
}
