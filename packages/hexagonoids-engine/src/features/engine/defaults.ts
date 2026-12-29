import {
  FIRE_COOLDOWN,
  GLOBE_ROCKS,
  PLAYER_STARTING_LIVES,
  ROCK_LARGE_SIZE,
  ROCK_LARGE_VALUE,
} from './constants.js'
import type {
  BulletState,
  GameState,
  PlayerState,
  RockState,
  ShipState,
} from './types.js'
import { HOME } from './world.js'

/**
 * Default ship state. `orientation` and `angularVelocity` are omitted — callers
 * must supply fresh instances to avoid shared mutable references.
 */
export const defaultShipState: Omit<
  ShipState,
  'id' | 'playerId' | 'orientation' | 'angularVelocity'
> = {
  x: 0,
  y: 1,
  z: 0,
  yaw: 0,
  alive: true,
  firedAt: null,
}

/**
 * Default rock state. `orientation` and `angularVelocity` are omitted — callers
 * must supply fresh instances to avoid shared mutable references.
 */
export const defaultRockState: Omit<
  RockState,
  'id' | 'orientation' | 'angularVelocity'
> = {
  x: 0,
  y: 1,
  z: 0,
  size: ROCK_LARGE_SIZE,
  value: ROCK_LARGE_VALUE,
}

/**
 * Default bullet state. `orientation` and `angularVelocity` are omitted — callers
 * must supply fresh instances to avoid shared mutable references.
 */
export const defaultBulletState: Omit<
  BulletState,
  'id' | 'playerId' | 'orientation' | 'angularVelocity'
> = {
  x: 0,
  y: 1,
  z: 0,
  firedAt: null,
  isFromAfar: false,
}

export const defaultPlayerState: Omit<PlayerState, 'id'> = {
  opponent: false,
  from: HOME.id,
  alive: true,
  score: 0,
  roundPoints: 0,
  lives: PLAYER_STARTING_LIVES,
  burst: 1,
  burstShots: 0,
  fireWait: FIRE_COOLDOWN,
  burstFuel: 'both',
  shipId: null,
  startedAt: null,
  diedAt: null,
  regeneratedAt: null,
  leftPressedAt: null,
  rightPressedAt: null,
  thrustPressedAt: null,
}

export const defaultGameState: GameState = {
  ships: new Map(),
  rocks: new Map(),
  bullets: new Map(),
  players: new Map(),
  now: 0,
  mode: 'arena',
  world: HOME,
  useFastThrust: true,
  rockSupply: true,
  meteredFire: false,
  opponentLives: PLAYER_STARTING_LIVES + 1,
  globeRocks: GLOBE_ROCKS,
  rockGrowth: 0,
  startedAt: null,
  // Null, and not 0: when a whole number becomes one with decimals later, every step takes a tenth longer in V8.
  roundStartedAt: null,
  endedAt: null,
  rounds: [],
  nextRoundAt: null,
}
