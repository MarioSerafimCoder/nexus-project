import type { Timbre } from './game/aethra/cards.ts'

export type ArtAsset = { src: string; fit: 'contain' | 'cover'; position: string }
export type TimbreVisual = { key: string; accent: string; frame: ArtAsset | null }
const asset = (src: string, fit: ArtAsset['fit'] = 'cover', position = '50% 35%'): ArtAsset => ({ src, fit, position })

// Artwork is independent of the card's name, rules, costs and combat values.
export const CARD_VISUALS: Record<string, ArtAsset> = {
  H01: asset('/aethra/heroes/H01.png', 'cover', '50% 0%'),
  H02: asset('/aethra/heroes/H02.png', 'cover', '50% 0%'),
  // Register further portraits only after the real files are available.
}

export const TIMBRE_VISUALS: Record<Timbre, TimbreVisual> = {
  'Térmico': { key: 'termico', accent: '#ef9a62', frame: asset('/aethra/frames/termico.png', 'contain', 'center') },
  'Cinético': { key: 'cinetico', accent: '#75c8c5', frame: asset('/aethra/frames/cinetico.png', 'contain', 'center') },
  'Elétrico': { key: 'eletrico', accent: '#b19cdb', frame: asset('/aethra/frames/eletrico.png', 'contain', 'center') },
  'Vibracional': { key: 'vibracional', accent: '#d2ab65', frame: asset('/aethra/frames/vibracional.png', 'contain', 'center') },
  'Luminoso': { key: 'luminoso', accent: '#eee4ba', frame: asset('/aethra/frames/luminoso.png', 'contain', 'center') },
  'Neutro': { key: 'neutro', accent: '#aab9c5', frame: null },
}

export const BRAND_VISUALS: Record<'logo' | 'cardBack' | 'arena', ArtAsset> = {
  logo: asset('/aethra/branding/logo.png', 'contain', 'center'),
  cardBack: asset('/aethra/branding/back-minimal.jpg', 'cover', 'center'),
  arena: asset('/aethra/worlds/arena-prototype.svg', 'cover', '50% 45%'),
}

export const cardVisual = (id: string): ArtAsset | undefined => Object.hasOwn(CARD_VISUALS, id) ? CARD_VISUALS[id] : undefined
export const timbreVisual = (timbre: Timbre): TimbreVisual => TIMBRE_VISUALS[timbre]
