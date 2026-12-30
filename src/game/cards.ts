export type Side = 'player' | 'opponent'

export type Effect =
  | { kind: 'damage'; amount: number }
  | { kind: 'repair'; amount: number }
  | { kind: 'draw'; amount: number }

type CardBase = { name: string; cost: number; art: number; faction: Side }
export type UnitCard = CardBase & {
  kind: 'unit'
  attack: number
  health: number
  guard?: boolean
}
export type TacticCard = CardBase & { kind: 'tactic'; effect: Effect }
export type Card = UnitCard | TacticCard

export const CARDS: Record<string, Card> = {
  scout: { name: 'Drone Batedor', kind: 'unit', cost: 1, attack: 2, health: 2, art: 0, faction: 'player' },
  aegis: { name: 'Sentinela Aegis', kind: 'unit', cost: 2, attack: 1, health: 4, guard: true, art: 1, faction: 'player' },
  vanguard: { name: 'Vanguarda Prisma', kind: 'unit', cost: 4, attack: 4, health: 5, art: 1, faction: 'player' },
  pulse: { name: 'Pulso de Íons', kind: 'tactic', cost: 2, effect: { kind: 'damage', amount: 3 }, art: 2, faction: 'player' },
  repair: { name: 'Reparo de Campo', kind: 'tactic', cost: 1, effect: { kind: 'repair', amount: 3 }, art: 1, faction: 'player' },
  relay: { name: 'Relé de Dados', kind: 'tactic', cost: 2, effect: { kind: 'draw', amount: 2 }, art: 2, faction: 'player' },
  stalker: { name: 'Drone Caçador', kind: 'unit', cost: 1, attack: 2, health: 1, art: 3, faction: 'opponent' },
  forge: { name: 'Guardião da Forja', kind: 'unit', cost: 2, attack: 2, health: 3, guard: true, art: 4, faction: 'opponent' },
  titan: { name: 'Titã de Escória', kind: 'unit', cost: 4, attack: 5, health: 4, art: 4, faction: 'opponent' },
  surge: { name: 'Surto de Fenda', kind: 'tactic', cost: 2, effect: { kind: 'damage', amount: 3 }, art: 5, faction: 'opponent' },
  weld: { name: 'Solda de Plasma', kind: 'tactic', cost: 1, effect: { kind: 'repair', amount: 3 }, art: 4, faction: 'opponent' },
  scan: { name: 'Varredura Espectral', kind: 'tactic', cost: 2, effect: { kind: 'draw', amount: 2 }, art: 5, faction: 'opponent' },
}

export const DECKS: Record<Side, string[]> = {
  player: ['scout', 'scout', 'scout', 'scout', 'aegis', 'aegis', 'aegis', 'vanguard', 'vanguard', 'vanguard', 'pulse', 'pulse', 'pulse', 'repair', 'repair', 'relay'],
  opponent: ['stalker', 'stalker', 'stalker', 'stalker', 'forge', 'forge', 'forge', 'titan', 'titan', 'titan', 'surge', 'surge', 'surge', 'weld', 'weld', 'scan'],
}

export function getCard(id: string): Card {
  const card = Object.hasOwn(CARDS, id) ? CARDS[id] : undefined
  if (!card) throw new Error(`Carta desconhecida: ${id}`)
  return card
}

export function cardText(card: Card): string {
  if (card.kind === 'unit') return card.guard ? 'Guarda · atrai ataques' : 'Ataca a partir do próximo turno.'
  const { kind, amount } = card.effect
  if (kind === 'draw') return `Compre ${amount} cartas.`
  if (kind === 'repair') return `Restaure ${amount} de vida de um aliado.`
  return `Cause ${amount} de dano a um inimigo.`
}
