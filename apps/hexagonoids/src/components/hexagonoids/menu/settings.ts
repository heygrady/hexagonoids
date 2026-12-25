import { isRecord, readStored, writeStored } from '../utils/storage'

export const SETTINGS_KEY = 'hexagonoids:settings'

export const FEWEST_OPPONENTS = 2
export const MOST_OPPONENTS = 10

/** What the player can change. The game remembers it. */
export interface GameSettings {
  /** In every mode of the game. */
  sound: boolean
  /** How many other ships there are in the arena. */
  opponents: number
}

const DEFAULT_SETTINGS: GameSettings = { sound: true, opponents: 4 }

const isNumberOfOpponents = (value: unknown): value is number =>
  Number.isInteger(value) &&
  Number(value) >= FEWEST_OPPONENTS &&
  Number(value) <= MOST_OPPONENTS

export function loadSettings(): GameSettings {
  const saved = readStored(SETTINGS_KEY)
  const { sound, opponents } = isRecord(saved) ? saved : {}
  return {
    sound: typeof sound === 'boolean' ? sound : DEFAULT_SETTINGS.sound,
    opponents: isNumberOfOpponents(opponents)
      ? opponents
      : DEFAULT_SETTINGS.opponents,
  }
}

export function saveSettings(settings: GameSettings): void {
  writeStored(SETTINGS_KEY, settings)
}
