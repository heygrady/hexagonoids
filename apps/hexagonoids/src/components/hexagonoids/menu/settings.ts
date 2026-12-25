import { isRecord, readStored, writeStored } from '../utils/storage'

export const SETTINGS_KEY = 'hexagonoids:settings'

/** What the player can change, in every mode of the game. */
export interface GameSettings {
  sound: boolean
}

export function loadSettings(): GameSettings {
  const saved = readStored(SETTINGS_KEY)
  const sound = isRecord(saved) ? saved.sound : undefined
  return { sound: typeof sound === 'boolean' ? sound : true }
}

export function saveSettings(settings: GameSettings): void {
  writeStored(SETTINGS_KEY, settings)
}
