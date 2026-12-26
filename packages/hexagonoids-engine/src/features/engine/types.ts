import type { EngineHooks } from './hooks.js'
import type { Quaternion, Vector3 } from './maths/vectors.js'

// ── Union types ──────────────────────────────────────────────────────────────

export type EntityType = 'ship' | 'rock' | 'bullet'

export type CollisionType =
  | 'bullet-rock'
  | 'bullet-ship'
  | 'ship-rock'
  | 'ship-ship'

export type GameMode = 'single' | 'arena' | 'overseer'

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
  alive: boolean
  score: number
  lives: number

  /** ID of the player's ship */
  shipId: string | null

  /** Timestamp (game time ms) when the player started */
  startedAt: number | null

  /** Timestamp (game time ms) when the player last died */
  diedAt: number | null

  /** Timestamp (game time ms) when the player last regenerated */
  regeneratedAt: number | null

  /** The number of the wave that the player is in. 0 until the first rocks come in. */
  wave: number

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

  /** Whether thrust and movement use the fast scalar maths. The slower, plain maths is there to check it. */
  useFastThrust: boolean

  /** Whether rocks come in by themselves. An exercise that places its own rocks turns this off. */
  rockSupply: boolean

  /** Large rocks in the first wave of the arena. */
  arenaRocks: number

  /** How much rock the overseer's world holds, counted in large ones: see `supplyGlobe`. */
  globeRocks: number

  /** Timestamp (game time ms) when the game started */
  startedAt: number | null

  /** Timestamp (game time ms) when the game ended */
  endedAt: number | null
}

// ── Engine options ───────────────────────────────────────────────────────────

export interface EngineOptions {
  mode?: GameMode
  seed?: string
  useFastThrust?: boolean
  /** For every tick that gets no hooks of its own. */
  hooks?: EngineHooks
}
