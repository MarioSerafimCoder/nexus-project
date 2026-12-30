import { CARDS, DECKS } from './cards.ts'

export const DECK_SIZE = 16
export const MAX_COPIES = 4

export function defaultPlayerDeck(): string[] {
  return [...DECKS.player]
}

/** Return a user-facing error, or null when the deck can start a match. */
export function validateDeck(ids: readonly string[]): string | null {
  if (!Array.isArray(ids) || ids.length !== DECK_SIZE) return `O deck precisa ter ${DECK_SIZE} cartas.`
  const copies = new Map<string, number>()
  let hasStarter = false
  for (const id of ids) {
    if (typeof id !== 'string' || !Object.hasOwn(CARDS, id)) return 'O deck contém uma carta desconhecida.'
    const count = (copies.get(id) ?? 0) + 1
    if (count > MAX_COPIES) return `Cada carta pode aparecer até ${MAX_COPIES} vezes.`
    copies.set(id, count)
    const card = CARDS[id]!
    if (card.kind === 'unit' && card.cost === 1) hasStarter = true
  }
  return hasStarter ? null : 'Inclua pelo menos uma unidade de custo 1 para iniciar a partida.'
}
