export type Difficulty = 'easy' | 'normal' | 'hard'

export type LobbySettings = {
  reducedMotion: boolean
  confirmRestart: boolean
}

export const DEFAULT_LOBBY_SETTINGS: LobbySettings = {
  reducedMotion: false,
  confirmRestart: true,
}
