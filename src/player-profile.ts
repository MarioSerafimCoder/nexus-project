import { defaultPlayerDeck, validateDeck } from './game/decks.ts'
import type { Difficulty, LobbySettings } from './lobby-types.ts'

export const PROFILE_SAVE = 'nexus-player-profile-v1'
export const MATCH_CONFIG_SAVE = 'nexus-match-config-v1'
export type PlayerProfile = { deck: string[]; settings: LobbySettings }
export type MatchConfig = { difficulty: Difficulty; deck: string[] }

export function defaultProfile(): PlayerProfile {
  return { deck: defaultPlayerDeck(), settings: { reducedMotion: false, confirmRestart: true } }
}

export function readProfile(): PlayerProfile {
  const defaults = defaultProfile()
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_SAVE) ?? 'null') as Partial<PlayerProfile> | null
    if (!value) return defaults
    return {
      deck: Array.isArray(value.deck) && !validateDeck(value.deck) ? [...value.deck] : defaults.deck,
      settings: { reducedMotion: value.settings?.reducedMotion === true, confirmRestart: value.settings?.confirmRestart !== false },
    }
  } catch { return defaults }
}

export function readMatchConfig(): MatchConfig {
  const defaults: MatchConfig = { difficulty: 'normal', deck: defaultPlayerDeck() }
  try {
    const value = JSON.parse(localStorage.getItem(MATCH_CONFIG_SAVE) ?? 'null') as Partial<MatchConfig> | null
    if (!value) return defaults
    return {
      difficulty: value.difficulty && ['easy', 'normal', 'hard'].includes(value.difficulty) ? value.difficulty : 'normal',
      deck: Array.isArray(value.deck) && !validateDeck(value.deck) ? [...value.deck] : defaults.deck,
    }
  } catch { return defaults }
}
