import type { Card, Timbre } from './game/aethra/cards.ts'

export type ArtAsset = { src: string; fit: 'contain' | 'cover'; position: string }
export type TimbreVisual = { key: string; accent: string; frame: ArtAsset | null }
const asset = (src: string, fit: ArtAsset['fit'] = 'cover', position = '50% 35%'): ArtAsset => ({ src, fit, position })

// Vite supplies the paths of public files that actually exist. The fallback
// keeps the two original portraits available in standalone Node tests.
declare const __AETHRA_CARD_ART_PATHS__: string[]
const originalPortraits = ['/aethra/heroes/H01.png', '/aethra/heroes/H02.png']
const folders: Record<string, string> = {
  H: 'heroes', L: 'characters', F: 'spells', A: 'weapons', C: 'worlds',
}

// Artwork remains independent of names, rules, costs and combat values.
export function buildCardVisuals(paths: readonly string[]): Record<string, ArtAsset> {
  const result: Record<string, ArtAsset> = {}
  // Prefer an existing PNG when both formats are present.
  for (const path of [...paths].sort((a, b) => Number(a.endsWith('.png')) - Number(b.endsWith('.png')))) {
    const match = /^\/aethra\/([a-z]+)\/([HLFAC]\d{2})\.(png|webp)$/.exec(path)
    if (!match) continue
    const [, folder, id] = match
    if (!folder || !id || folders[id[0] ?? ''] !== folder) continue
    const kind = id[0]
    result[id] = kind === 'H' ? asset(path, 'cover', '50% 0%')
      : kind === 'C' ? asset(path, 'cover', 'center')
      : kind === 'F' ? asset(path, 'cover', '50% 40%')
      : asset(path, 'contain', '50% 50%')
  }
  return result
}

export const CARD_VISUALS = buildCardVisuals(
  typeof __AETHRA_CARD_ART_PATHS__ === 'undefined' ? originalPortraits : __AETHRA_CARD_ART_PATHS__,
)

export const TIMBRE_VISUALS: Record<Timbre, TimbreVisual> = {
  'Térmico': { key: 'termico', accent: '#ef9a62', frame: asset('/aethra/frames/termico.png', 'contain', 'center') },
  'Cinético': { key: 'cinetico', accent: '#75c8c5', frame: asset('/aethra/frames/cinetico.png', 'contain', 'center') },
  'Elétrico': { key: 'eletrico', accent: '#b19cdb', frame: asset('/aethra/frames/eletrico.png', 'contain', 'center') },
  'Vibracional': { key: 'vibracional', accent: '#d2ab65', frame: asset('/aethra/frames/vibracional.png', 'contain', 'center') },
  'Luminoso': { key: 'luminoso', accent: '#eee4ba', frame: asset('/aethra/frames/luminoso.png', 'contain', 'center') },
  'Neutro': { key: 'neutro', accent: '#aab9c5', frame: null },
}

type CardFrameVisual = TimbreVisual & { costAnchor?: readonly [number, number] }
const frameAnchors: Record<'hero' | 'spell', Record<string, readonly [number, number]>> = {
  hero: { termico: [15.4, 18.8], cinetico: [15.8, 20.6], eletrico: [15.4, 17.8], vibracional: [15.8, 19.8], luminoso: [15.8, 20.3] },
  spell: { termico: [13.7, 11.2], cinetico: [13.7, 13], eletrico: [14.8, 10.7], vibracional: [13.7, 13], luminoso: [13.7, 13.3] },
}
function makeTypeFrames(kind: 'hero' | 'spell'): Record<Timbre, CardFrameVisual> {
  return Object.fromEntries(Object.entries(TIMBRE_VISUALS).map(([timbre, visual]) => [timbre,
    visual.frame ? { ...visual, frame: asset(`/aethra/frames/${kind}-${visual.key}.png`, 'contain', 'center'),
      costAnchor: frameAnchors[kind][visual.key] } : visual,
  ])) as Record<Timbre, CardFrameVisual>
}
const typeFrames = { hero: makeTypeFrames('hero'), spell: makeTypeFrames('spell') }
const neutralFrames = {
  unit: { ...TIMBRE_VISUALS.Neutro, key: 'neutro-unit', frame: asset('/aethra/frames/neutral-unit.png', 'contain', 'center'), costAnchor: [15.6, 11.5] },
  weapon: { ...TIMBRE_VISUALS.Neutro, key: 'neutro-weapon', frame: asset('/aethra/frames/neutral-weapon.png', 'contain', 'center'), costAnchor: [15.6, 11.5] },
  scenario: { ...TIMBRE_VISUALS.Neutro, key: 'neutro-scenario', frame: asset('/aethra/frames/neutral-scenario.png', 'contain', 'center'), costAnchor: [15.2, 11.5] },
} satisfies Record<'unit' | 'weapon' | 'scenario', CardFrameVisual>

export function cardFrameVisual(card: Pick<Card, 'kind' | 'timbre'>): CardFrameVisual {
  if (card.kind === 'hero' || card.kind === 'spell') return typeFrames[card.kind][card.timbre]
  if (card.timbre === 'Neutro') return neutralFrames[card.kind]
  return TIMBRE_VISUALS[card.timbre]
}

export const BRAND_VISUALS: Record<'logo' | 'cardBack' | 'arena', ArtAsset> = {
  logo: asset('/aethra/branding/logo.png', 'contain', 'center'),
  cardBack: asset('/aethra/branding/back-minimal.jpg', 'cover', 'center'),
  arena: asset('/aethra/worlds/arena.webp', 'cover', '50% 50%'),
}

export const cardVisual = (id: string): ArtAsset | undefined => Object.hasOwn(CARD_VISUALS, id) ? CARD_VISUALS[id] : undefined
export const timbreVisual = (timbre: Timbre): TimbreVisual => TIMBRE_VISUALS[timbre]
