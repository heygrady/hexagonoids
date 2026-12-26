import { GLOBE_ROCKS } from '@heygrady/hexagonoids-engine'

import { isRecord, readStored, writeStored } from '../utils/storage'
import type { GameType } from './screenState'

export const SETTINGS_KEY = 'hexagonoids:settings'

export const FEWEST_OPPONENTS = 1
export const MOST_OPPONENTS = 10

/** How many ships the overseer's world can have. With 30, each has about a screen of the globe for itself. */
export const SHIP_COUNTS = ['10', '30', '60'] as const
export type ShipCount = (typeof SHIP_COUNTS)[number]

/** How much rock there is on the globe, counted in large ones. */
export const ROCKS = { low: 20, medium: GLOBE_ROCKS, high: 80 }
export type RockLevel = keyof typeof ROCKS
export const ROCK_LEVELS = Object.keys(ROCKS) as RockLevel[]

/**
 * How much rock there is in the overseer's world. A crowd of 60 ships gets more, so that the globe looks as full of rocks as
 * of ships. It does not get twice as much, and never more than the most: that would be a swarm on the screen.
 */
export const rocksOfWorld = (ships: ShipCount, level: RockLevel): number =>
  Math.min(ROCKS.high, Math.round(ROCKS[level] * (ships === '60' ? 1.4 : 1)))

export const POPULATIONS = ['current', 'heroes', 'fresh'] as const
/**
 * Who flies the ships of the arena: the populations that go on from game to game, the best pilots so far, or new
 * populations for each game.
 */
export type PopulationChoice = (typeof POPULATIONS)[number]

/** What the player can change. The game remembers it. */
export interface GameSettings {
  /** In every mode of the game. */
  sound: boolean
  /** How many other ships there are in the arena. */
  opponents: number
  /** How full of rocks the arena is. */
  rocks: RockLevel
  population: PopulationChoice
  /** How many ships live in the overseer's world. */
  ships: ShipCount
  /** How full of rocks that world is. */
  overseerRocks: RockLevel
  /** The game that was played last. The main menu starts there. */
  lastGame: GameType
}

const DEFAULT_SETTINGS: GameSettings = {
  sound: true,
  opponents: 8,
  rocks: 'medium',
  population: 'current',
  ships: '30',
  overseerRocks: 'medium',
  lastGame: 'play',
}

const isNumberOfOpponents = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= FEWEST_OPPONENTS &&
  value <= MOST_OPPONENTS

const isRockLevel = (value: unknown): value is RockLevel =>
  typeof value === 'string' && Object.hasOwn(ROCKS, value)

const isPopulation = (value: unknown): value is PopulationChoice =>
  POPULATIONS.some((choice) => choice === value)

const isShipCount = (value: unknown): value is ShipCount =>
  SHIP_COUNTS.some((count) => count === value)

const isGame = (value: unknown): value is GameType =>
  value === 'play' || value === 'arena' || value === 'overseer'

/** What was saved. Anything that makes no sense is as it was at first. */
export function loadSettings(): GameSettings {
  const stored = readStored(SETTINGS_KEY)
  const saved = isRecord(stored) ? stored : {}
  const { sound, opponents, rocks, population } = saved
  const { ships, overseerRocks, lastGame } = saved
  const other = DEFAULT_SETTINGS
  return {
    sound: typeof sound === 'boolean' ? sound : other.sound,
    opponents: isNumberOfOpponents(opponents) ? opponents : other.opponents,
    rocks: isRockLevel(rocks) ? rocks : other.rocks,
    population: isPopulation(population) ? population : other.population,
    ships: isShipCount(ships) ? ships : other.ships,
    overseerRocks: isRockLevel(overseerRocks)
      ? overseerRocks
      : other.overseerRocks,
    lastGame: isGame(lastGame) ? lastGame : other.lastGame,
  }
}

export function saveSettings(settings: GameSettings): void {
  writeStored(SETTINGS_KEY, settings)
}
