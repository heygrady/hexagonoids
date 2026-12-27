import { HOME, GLOBE_ROCKS, type World } from '@heygrady/hexagonoids-engine'

import { isRecord, readStored, writeStored } from '../utils/storage'
import type { GameType } from './screenState'

export const SETTINGS_KEY = 'hexagonoids:settings'

/** Without any, the player is alone with the rocks. */
export const FEWEST_OPPONENTS = 0
export const MOST_OPPONENTS = 10

/**
 * How many opponents a world has for a number that the player chose. On Home it is that number.
 *
 * Opponents come in around the player, wherever that is. So a world with twice the radius has four times the ground, but only
 * twice as many of them are needed to meet one as often. There are never more than the board has lines. Only a player who chose
 * to be alone is alone.
 */
export const opponentsOn = ({ radius }: World, chosen: number): number => {
  if (chosen === 0) return 0
  const wanted = Math.round((chosen * radius) / HOME.radius)
  return Math.max(1, Math.min(MOST_OPPONENTS, wanted))
}

/** How many ships the overseer's world can have. With 30, each has about a screen of the globe for itself. */
export const SHIP_COUNTS = ['10', '30', '60'] as const
export type ShipCount = (typeof SHIP_COUNTS)[number]
const MOST_SHIPS = 60

/** How many ships that is on a world. They are all over the globe, so a giant would need more than there can be. */
export const shipsOn = ({ surface }: World, chosen: ShipCount): number =>
  Math.max(1, Math.min(MOST_SHIPS, Math.round(Number(chosen) * surface)))

/** How much rock there is on the globe, counted in large ones. */
export const ROCKS = { low: 20, medium: GLOBE_ROCKS, high: 80, max: 128 }
export type RockLevel = keyof typeof ROCKS
export const ROCK_LEVELS = Object.keys(ROCKS) as RockLevel[]

/**
 * How much rock there is in the overseer's world. A crowd of 60 ships gets more with Low and Medium, so that the globe looks as
 * full of rocks as of ships. It does not get twice as much, and High and Max stay as they are: more would be a swarm.
 */
export const rocksOfWorld = (ships: ShipCount, level: RockLevel): number =>
  ships === '60' && ROCKS[level] < ROCKS.high
    ? Math.round(ROCKS[level] * 1.4)
    : ROCKS[level]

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
  /** How full of rocks the arena is. A player who is alone starts with so many, and more and more come. */
  rocks: RockLevel
  population: PopulationChoice
  /** How many ships live in the overseer's world. */
  ships: ShipCount
  /** How full of rocks that world is. */
  overseerRocks: RockLevel
  /** How full of rocks every world of the campaign is. */
  campaignRocks: RockLevel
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
  campaignRocks: 'high',
  lastGame: 'arena',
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
  value === 'arena' || value === 'campaign' || value === 'overseer'

/** What was saved. Anything that makes no sense is as it was at first. */
export function loadSettings(): GameSettings {
  const stored = readStored(SETTINGS_KEY)
  const saved = isRecord(stored) ? stored : {}
  const { sound, opponents, rocks, population } = saved
  const { ships, overseerRocks, campaignRocks, lastGame } = saved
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
    campaignRocks: isRockLevel(campaignRocks)
      ? campaignRocks
      : other.campaignRocks,
    lastGame: isGame(lastGame) ? lastGame : other.lastGame,
  }
}

export function saveSettings(settings: GameSettings): void {
  writeStored(SETTINGS_KEY, settings)
}
