import type { RNG } from '@neat-evolution/utils'
import type { WorldId } from '../worlds/worlds.js'

import type { EngineHooks } from './hooks.js'
import type { Quaternion, Vector3 } from './maths/vectors.js'
import type { World } from './world.js'

// ── Union types ──────────────────────────────────────────────────────────────

export type EntityType = 'ship' | 'rock' | 'bullet'

export type CollisionType =
  | 'bullet-rock'
  | 'bullet-ship'
  | 'ship-rock'
  | 'ship-ship'

/** Which kills replenish a player's burst reserve. */
export type BurstFuel = 'both' | 'rocks' | 'ships'

/** The arena is for people, with opponents or alone. An overseer looks after a world of pilots. */
export type GameMode = 'arena' | 'overseer'

// ── Entity references ────────────────────────────────────────────────────────

export interface EntityRef {
  id: string
  type: EntityType
}

// ── Entity state interfaces ──────────────────────────────────────────────────

export interface ShipState {
  id: string

  /** Player who owns this ship */
  playerId: string

  /** Quaternion encoding the entity's position/orientation on the sphere */
  orientation: Quaternion

  /** Cached unit-sphere position for fast spatial queries. */
  x: number
  y: number
  z: number

  /**
   * Angular velocity of the ship as a 3D vector.
   * Direction: axis of rotation on the sphere.
   * Magnitude: angular speed in radians per second.
   */
  angularVelocity: Vector3

  /**
   * Where the ship points, in radians from the forward side of its own frame
   * (`orientation`). More is further right. It is not a direction on the map,
   * because the frame turns as the ship flies: see `getShipAxes`.
   */
  yaw: number

  /** Whether the ship is alive (not exploding) */
  alive: boolean

  /** Timestamp (game time ms) when a projectile was last fired */
  firedAt: number | null
}

export interface RockState {
  id: string

  /** Quaternion encoding the entity's position/orientation on the sphere */
  orientation: Quaternion

  /** Cached unit-sphere position for fast spatial queries. */
  x: number
  y: number
  z: number

  /**
   * Angular velocity of the rock as a 3D vector.
   * Direction: axis of rotation on the sphere.
   * Magnitude: angular speed in radians per second.
   */
  angularVelocity: Vector3

  /** Size of the rock: 2 = large, 1 = medium, 0 = small */
  size: 0 | 1 | 2

  /** Point value of the rock */
  value: number
}

export interface BulletState {
  id: string

  /** Quaternion encoding the entity's position/orientation on the sphere */
  orientation: Quaternion

  /** Cached unit-sphere position for fast spatial queries. */
  x: number
  y: number
  z: number

  /**
   * Angular velocity of the bullet as a 3D vector.
   * Direction: axis of rotation on the sphere.
   * Magnitude: angular speed in radians per second.
   */
  angularVelocity: Vector3

  /** Timestamp (game time ms) when the bullet was fired */
  firedAt: number | null

  /** ID of the player who fired this bullet. The shot still scores when their ship is gone. */
  playerId: string

  /** An opponent fired it where no person sees that ship. It flies through the ships of people. */
  isFromAfar: boolean
}

// ── Player state ─────────────────────────────────────────────────────────────

export interface PlayerState {
  id: string
  /** Whether it is an opponent in the arena, and not a person. Somebody else presses its keys. */
  opponent: boolean
  /** The world that it comes from. It is the one that the game is on, until somebody says otherwise. The engine does not care. */
  from: WorldId
  alive: boolean
  /** An opponent's points start again after its fourth lost ship, and not with a round. Those of a person start with each round. */
  score: number
  /** What it has made since the round began. That stays when its points start again. */
  roundPoints: number
  /** How many ships are left after the one that flies, or after the next one while an opponent is away. */
  lives: number

  /** Burst reserve fuel in [0, 1], drained by firing and refilled by destroying small rocks. */
  burst: number

  /** Shots fired in the current burst since the last pause or tier reset. */
  burstShots: number

  /** Required wait (ms) after `ship.firedAt` before the next shot can fire. */
  fireWait: number

  /** Which kills replenish burst reserve ('both' | 'rocks' | 'ships'). */
  burstFuel: BurstFuel

  /** ID of the player's ship */
  shipId: string | null

  /** Timestamp (game time ms) when the player started */
  startedAt: number | null

  /** Timestamp (game time ms) when the player last died */
  diedAt: number | null

  /** Timestamp (game time ms) when the player last regenerated */
  regeneratedAt: number | null

  /** Timestamp (game time ms) when the left turn input started being held */
  leftPressedAt: number | null

  /** Timestamp (game time ms) when the right turn input started being held */
  rightPressedAt: number | null

  /** Timestamp (game time ms) when the thrust input started being held */
  thrustPressedAt: number | null
}

// ── Player inputs ────────────────────────────────────────────────────────────

export interface PlayerInputState {
  left: boolean
  right: boolean
  thrust: boolean
  fire: boolean
}

export interface PlayerInputs {
  [playerId: string]: PlayerInputState
}

// ── Rounds ───────────────────────────────────────────────────────────────────

/** The points of a player when a round ended. */
export interface RoundScore {
  playerId: string
  score: number
  /** How many of them it made in this round. With a fourth lost ship in between, that is more than the score. */
  made: number
}

/** A finished round: the points of everybody, the person first. */
export type Round = readonly RoundScore[]

// ── Game state ───────────────────────────────────────────────────────────────

export interface GameState {
  ships: Map<string, ShipState>
  rocks: Map<string, RockState>
  bullets: Map<string, BulletState>
  players: Map<string, PlayerState>

  /** Game time in milliseconds since start */
  now: number

  /** Game mode */
  mode: GameMode

  /** The globe that it is on. Change it only between two games. */
  world: World

  /** Whether thrust and movement use the fast scalar maths. The slower, plain maths is there to check it. */
  useFastThrust: boolean

  /** Whether rocks come in by themselves. An exercise that places its own rocks turns this off. */
  rockSupply: boolean

  /** Whether human players use the metered burst reserve gun. Opponents are always metered. */
  meteredFire: boolean

  /** Total ships per opponent turn before its score resets (default 4: 1 active + 3 spare). */
  opponentLives: number

  /**
   * How full of rock the globe is when a round begins: so much would be on Home, counted in large ones. A smaller world has
   * less, and a larger one more. See `rockAmount`.
   */
  globeRocks: number

  /** How much rock comes on top in each minute of a round. So much would be on Home, too. */
  rockGrowth: number

  /** Timestamp (game time ms) when the game started */
  startedAt: number | null

  /** Timestamp (game time ms) when the round began that is on, or the last one. Null before the first. */
  roundStartedAt: number | null

  /** Timestamp (game time ms) when a round ended. It is null again when the next one begins. */
  endedAt: number | null

  /** The finished rounds of the game. */
  rounds: Round[]

  /** Timestamp (game time ms) when the next round begins. Null while nobody counts down to one. */
  nextRoundAt: number | null
}

export interface EngineInstance {
  state: GameState
  /** `reseed` replaces it. Read it when you need it, and do not keep it. */
  readonly rng: RNG
  tick: (inputs: PlayerInputs, dtMs: number, hooks?: EngineHooks) => void
  /** After a crash that ends the game, let the shots still in the air land and score. For training. */
  landShots: (dtMs: number, hooks?: EngineHooks) => void
  mutate: (fn: (state: GameState) => void) => void
  /** Start again with other random numbers, and a player alone in the arena. The clock and the ids start at zero. */
  reseed: (seed: string, playerId: string) => void
}

// ── Engine options ───────────────────────────────────────────────────────────

export interface EngineOptions {
  mode?: GameMode
  /** Home, if nobody says otherwise. */
  world?: World
  seed?: string
  useFastThrust?: boolean
  /** For every tick that gets no hooks of its own. */
  hooks?: EngineHooks
}
