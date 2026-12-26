import { ARENA_ROCKS } from '@heygrady/hexagonoids-engine'

import { isRecord, readStored, writeStored } from '../utils/storage'

export const SETTINGS_KEY = 'hexagonoids:settings'

export const FEWEST_OPPONENTS = 2
export const MOST_OPPONENTS = 10

export const FEWEST_ROCKS = 4
export const MOST_ROCKS = 16

/** What the player can change. The game remembers it. */
export interface GameSettings {
  /** In every mode of the game. */
  sound: boolean
  /** How many other ships there are in the arena. */
  opponents: number
  /** How many large rocks the first wave of the arena brings. */
  rocks: number
}

const DEFAULT_SETTINGS: GameSettings = {
  sound: true,
  opponents: 4,
  rocks: ARENA_ROCKS,
}

/** A saved number, or `other` if it is not a whole number from `lowest` to `highest`. */
const numberFrom = (
  value: unknown,
  lowest: number,
  highest: number,
  other: number
): number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= lowest &&
  value <= highest
    ? value
    : other

export function loadSettings(): GameSettings {
  const saved = readStored(SETTINGS_KEY)
  const { sound, opponents, rocks } = isRecord(saved) ? saved : {}
  return {
    sound: typeof sound === 'boolean' ? sound : DEFAULT_SETTINGS.sound,
    opponents: numberFrom(
      opponents,
      FEWEST_OPPONENTS,
      MOST_OPPONENTS,
      DEFAULT_SETTINGS.opponents
    ),
    rocks: numberFrom(rocks, FEWEST_ROCKS, MOST_ROCKS, DEFAULT_SETTINGS.rocks),
  }
}

export function saveSettings(settings: GameSettings): void {
  writeStored(SETTINGS_KEY, settings)
}
