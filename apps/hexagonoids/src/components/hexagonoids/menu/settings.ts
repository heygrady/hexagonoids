import {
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

/** Density levels for ships in Watch mode, balanced by territory per ship across planet sizes. */
export const SHIP_LEVELS = ['low', 'med', 'high', 'max'] as const
export type ShipLevel = (typeof SHIP_LEVELS)[number]

/** Which pilot networks fly opponent ships in live games. */
export const PILOT_SOURCES = ['current', 'heroes'] as const
export type PilotSource = (typeof PILOT_SOURCES)[number]

/** AI turn length before score resets in Arena and Campaign. */
export const DIFFICULTY_LEVELS = ['normal', 'med', 'hard', 'max'] as const
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number]
export const DIFFICULTY_LIVES: Record<Difficulty, number> = {
  normal: 1,
  med: 2,
  hard: 3,
  max: 4,
}
/** AI decision period (ms) for each Difficulty level in Arena and Campaign (Watch/Title stay at 30 ms). */
export const DIFFICULTY_DECISION_MS: Record<Difficulty, number> = {
  normal: 110,
  med: 75,
  hard: 50,
  max: 30,
}
/** Minimum ms between AI shots for each Difficulty level in Arena and Campaign (Watch/Title stay at 0 ms). */
export const DIFFICULTY_SHOT_PAUSE_MS: Record<Difficulty, number> = {
  normal: 650,
  med: 550,
  hard: 300,
  max: 0,
}
const MIN_WATCH_SHIPS = 2
const MOST_SHIPS = 96

/** Minimum territory per ship in Home-globe surface units. */
export const TERRITORY_PER_SHIP: Record<ShipLevel, number> = {
  low: 1 / 8,
  med: 1 / 16,
  high: 1 / 24,
  max: 1 / 36,
}

/** How many ships that is on a world, preserving leopard-territory balance across sizes. */
export const shipsOn = ({ surface }: World, level: ShipLevel): number =>
  Math.max(
    MIN_WATCH_SHIPS,
    Math.min(MOST_SHIPS, Math.round(surface / TERRITORY_PER_SHIP[level]))
  )

/** How much rock there is on the globe, counted in large ones. */
export const ROCKS = { low: 24, medium: 42, high: 96, max: 144 }
export type RockLevel = keyof typeof ROCKS
export const ROCK_LEVELS = Object.keys(ROCKS) as RockLevel[]

/**
 * How much rock there is in Watch mode. A max crowd of ships gets more with Low and Medium, so that the globe looks as
 * full of rocks as of ships. It does not get twice as much, and High and Max stay as they are: more would be a swarm.
 */
export const rocksOfWorld = (ships: ShipLevel, level: RockLevel): number =>
  ships === 'max' && ROCKS[level] < ROCKS.high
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
  /** How many ships live in Watch mode. */
  ships: ShipLevel
  /** How full of rocks that world is. */
  overseerRocks: RockLevel
  /** How full of rocks every world of the campaign is. */
  campaignRocks: RockLevel
  /** How many opponents fly on every world of the campaign. */
  campaignShips: ShipLevel
  /** Whether human players use the metered burst reserve gun. AI opponents are always metered. */
  meteredFire: boolean
  /** AI lives per turn before score resets in Arena and Campaign. */
  difficulty: Difficulty
  /** Whether AI populations continue evolving in the background during play. */
  evolution: boolean
  /** Which pilot networks fly opponent ships in live games. */
  pilots: PilotSource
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
  ships: 'high',
  overseerRocks: 'high',
  campaignRocks: 'high',
  campaignShips: 'med',
  meteredFire: false,
  difficulty: 'normal',
  evolution: true,
  pilots: 'current',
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

const LEGACY_SHIP_COUNTS: Record<string, ShipLevel> = {
  '10': 'low',
  '30': 'med',
  '60': 'max',
}

const isShipLevel = (value: unknown): value is ShipLevel =>
  SHIP_LEVELS.some((level) => level === value)

const readShipLevel = (value: unknown): ShipLevel | undefined => {
  if (isShipLevel(value)) return value
  if (typeof value === 'string') return LEGACY_SHIP_COUNTS[value]
  return undefined
}

const isDifficulty = (value: unknown): value is Difficulty =>
  DIFFICULTY_LEVELS.some((level) => level === value)

const isPilotSource = (value: unknown): value is PilotSource =>
  PILOT_SOURCES.some((source) => source === value)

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
  const {
    ships,
    overseerRocks,
    campaignRocks,
    campaignShips,
    meteredFire,
    difficulty,
    evolution,
    pilots,
    lastGame,
  } = saved
  const other = DEFAULT_SETTINGS
  return {
    sound: typeof sound === 'boolean' ? sound : other.sound,
    soundVolume: isVolume(soundVolume) ? soundVolume : other.soundVolume,
    music: typeof music === 'boolean' ? music : other.music,
    musicVolume: isVolume(musicVolume) ? musicVolume : other.musicVolume,
    arenaWorld: isWorldId(arenaWorld) ? arenaWorld : other.arenaWorld,
    opponents: isNumberOfOpponents(opponents) ? opponents : other.opponents,
    rocks: isRockLevel(rocks) ? rocks : other.rocks,
    ships: readShipLevel(ships) ?? other.ships,
    overseerRocks: isRockLevel(overseerRocks)
      ? overseerRocks
      : other.overseerRocks,
    campaignRocks: isRockLevel(campaignRocks)
      ? campaignRocks
      : other.campaignRocks,
    campaignShips: readShipLevel(campaignShips) ?? other.campaignShips,
    meteredFire:
      typeof meteredFire === 'boolean' ? meteredFire : other.meteredFire,
    difficulty: isDifficulty(difficulty) ? difficulty : other.difficulty,
    evolution: typeof evolution === 'boolean' ? evolution : other.evolution,
    pilots: isPilotSource(pilots) ? pilots : other.pilots,
    lastGame: isGame(lastGame) ? lastGame : other.lastGame,
  }
}

export function saveSettings(settings: GameSettings): void {
  writeStored(SETTINGS_KEY, settings)
}
