import {
  GLOBE_ROCKS,
  isWorldId,
  type World,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

import { isRecord, readStored, writeStored } from '../utils/storage'
import type { GameType } from './screenState'

export const SETTINGS_KEY = 'hexagonoids:settings'

/** Without any, the player is alone with the rocks. */
export const FEWEST_OPPONENTS = 0
export const MOST_OPPONENTS = 10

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

export const FEWEST_VOLUME = 0
export const MOST_VOLUME = 10

const MUSIC_VOLUME_DB = [
  Number.NEGATIVE_INFINITY,
  -27,
  -21,
  -16,
  -12,
  -8,
  -5,
  -2,
  0,
  1,
  2,
] as const

/** Converts a `0..10` music volume setting to dB (0 is muted, 8 is 0 dB, 10 is +2 dB). */
export function musicVolumeDb(level: number): number {
  const clamped = Math.max(
    FEWEST_VOLUME,
    Math.min(MOST_VOLUME, Math.round(level))
  )
  return MUSIC_VOLUME_DB[clamped] ?? 0
}

/** Converts a `0..10` sound volume setting to linear gain (10 is exact 1.0). */
export function soundVolumeGain(level: number): number {
  const clamped = Math.max(
    FEWEST_VOLUME,
    Math.min(MOST_VOLUME, Math.round(level))
  )
  if (clamped === MOST_VOLUME) return 1
  if (clamped === FEWEST_VOLUME) return 0
  return (clamped / MOST_VOLUME) ** 2
}

/** What the player can change. The game remembers it. */
export interface GameSettings {
  /** In every mode of the game. */
  sound: boolean
  /** Sound effects volume, from 0 (muted) to 10 (full). */
  soundVolume: number
  /** Behind all of it, also in the menus. */
  music: boolean
  /** Music volume, from 0 (muted) to 10 (+2 dB; 8 is 0 dB). */
  musicVolume: number
  /** The world that the arena is on. If it is not open any more, that is Home. */
  arenaWorld: WorldId
  /** How many other ships there are in the arena, on every world. The board has a line for each of ten. */
  opponents: number
  /** How full of rocks the arena is. A player who is alone starts with so many, and more and more come. */
  rocks: RockLevel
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
  soundVolume: 10,
  music: true,
  musicVolume: 8,
  arenaWorld: 'home',
  opponents: 8,
  rocks: 'medium',
  ships: '30',
  overseerRocks: 'medium',
  campaignRocks: 'high',
  lastGame: 'arena',
}

const isVolume = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= FEWEST_VOLUME &&
  value <= MOST_VOLUME

const isNumberOfOpponents = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= FEWEST_OPPONENTS &&
  value <= MOST_OPPONENTS

const isRockLevel = (value: unknown): value is RockLevel =>
  typeof value === 'string' && Object.hasOwn(ROCKS, value)

const isShipCount = (value: unknown): value is ShipCount =>
  SHIP_COUNTS.some((count) => count === value)

const isGame = (value: unknown): value is GameType =>
  value === 'arena' || value === 'campaign' || value === 'overseer'

/** What was saved. Anything that makes no sense is as it was at first. */
export function loadSettings(): GameSettings {
  const stored = readStored(SETTINGS_KEY)
  const saved = isRecord(stored) ? stored : {}
  const {
    sound,
    soundVolume,
    music,
    musicVolume,
    arenaWorld,
    opponents,
    rocks,
  } = saved
  const { ships, overseerRocks, campaignRocks, lastGame } = saved
  const other = DEFAULT_SETTINGS
  return {
    sound: typeof sound === 'boolean' ? sound : other.sound,
    soundVolume: isVolume(soundVolume) ? soundVolume : other.soundVolume,
    music: typeof music === 'boolean' ? music : other.music,
    musicVolume: isVolume(musicVolume) ? musicVolume : other.musicVolume,
    arenaWorld: isWorldId(arenaWorld) ? arenaWorld : other.arenaWorld,
    opponents: isNumberOfOpponents(opponents) ? opponents : other.opponents,
    rocks: isRockLevel(rocks) ? rocks : other.rocks,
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
