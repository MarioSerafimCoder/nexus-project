import { CARDS, HEROES, getCard, type Timbre } from './cards.ts'

export const DECK_SIZE = 16
export const MAX_COPIES = 2
const TIMBRES: Timbre[] = ['Térmico', 'Cinético', 'Elétrico', 'Vibracional', 'Luminoso']
function heroTimbre(hero: string): Timbre | null {
  return HEROES.find(card => card.id === hero)?.timbre ?? null
}
export function defaultDeck(hero = 'H01', secondary?: string): string[] {
  const primary = heroTimbre(hero)
  if (!primary) throw new Error('Herói desconhecido.')
  const other = secondary ?? TIMBRES[(TIMBRES.indexOf(primary) + 1) % 5]!
  if (!TIMBRES.includes(other as Timbre) || other === primary) throw new Error('Timbre secundário inválido.')
  const a = String(TIMBRES.indexOf(primary) + 1).padStart(2, '0')
  const b = String(TIMBRES.indexOf(other as Timbre) + 1).padStart(2, '0')
  return [`L${a}`, `L${a}`, `L${b}`, `L${b}`, `F${a}`, `F${a}`, `F${b}`, `F${b}`,
    'L06', `L1${a[1]}`, 'L07', 'L08', 'L08', 'A02', `C${a}`, `C${b}`]
}
export const DEFAULT_DECK = defaultDeck()

export function monoDeck(hero: string): string[] {
  const primary = heroTimbre(hero)
  if (!primary) throw new Error('Herói desconhecido.')
  const i = TIMBRES.indexOf(primary) + 1
  const weapon = primary === 'Térmico' || primary === 'Vibracional' ? 'A01' : 'A02'
  const extra = primary === 'Luminoso' ? 'A01' :
    primary === 'Cinético' || primary === 'Elétrico' ? `L1${i}` : `C0${i}`
  return [`L0${i}`, `L0${i}`, `F0${i}`, `F0${i}`, 'L06', `L1${i}`, 'L07', 'L07',
    'L08', 'L08', 'L09', primary === 'Vibracional' ? 'L10' : 'L09', weapon, weapon, `C0${i}`, extra]
}

export function isMonoDeck(ids: readonly string[], hero: string): boolean {
  const primary = heroTimbre(hero)
  return ids.length === DECK_SIZE && ids.every(id => {
    const timbre = getCard(id).timbre
    return timbre === 'Neutro' || timbre === primary
  })
}

export function validateDeck(ids: readonly string[], hero = 'H01', secondary?: string): string | null {
  const primary = heroTimbre(hero)
  if (!primary) return 'Herói desconhecido.'
  if (secondary !== undefined && (!TIMBRES.includes(secondary as Timbre) || secondary === primary))
    return 'Escolha um Timbre secundário diferente do principal.'
  if (!Array.isArray(ids) || ids.length !== DECK_SIZE) return `O deck precisa ter ${DECK_SIZE} cartas.`
  const counts = new Map<string, number>()
  const timbres = new Set<Timbre>([primary])
  let starter = false
  for (const id of ids) {
    if (typeof id !== 'string' || !Object.hasOwn(CARDS, id)) return 'Carta desconhecida.'
    const card = getCard(id)
    if (card.kind === 'hero') return 'Heróis ficam fora do deck.'
    const count = (counts.get(id) ?? 0) + 1
    if (count > MAX_COPIES) return `Cada carta pode aparecer até ${MAX_COPIES} vezes.`
    counts.set(id, count)
    if (card.timbre !== 'Neutro') {
      timbres.add(card.timbre)
      if (secondary && card.timbre !== primary && card.timbre !== secondary) return 'Carta fora dos Timbres escolhidos.'
    }
    if (card.kind === 'unit' && card.cost === 1) starter = true
  }
  if (timbres.size > 2) return 'O deck aceita até dois Timbres.'
  return starter ? null : 'Inclua pelo menos um Lacaio de custo 1.'
}
