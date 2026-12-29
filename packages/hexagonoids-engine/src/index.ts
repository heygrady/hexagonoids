// Pure read-only arena helpers
export { findFreePlace } from './features/engine/arena/findFreePlace.js'
export {
  hasNextRound,
  pointsOf,
  winnerOf,
} from './features/engine/arena/rounds.js'
// Pure read-only burst profile helpers
export { burstPauseMs, burstShotLimit } from './features/engine/burst.js'
// Pure read-only collision helpers
export { canBeHit, greatCircleDistance } from './features/engine/canBeHit.js'
// Constants
export {
  ACCELERATION_RATE,
  ALONE_MOST_ROCKS,
  ALONE_ROCK_GROWTH,
  ARENA_COMPANY_RANGE,
  ARENA_ENTRY_PERIOD,
  ARENA_GUN_RANGE,
  ARENA_KILL_VALUE,
  ARENA_RETURN_PERIOD,
  ARENA_ROUNDS,
  BOT_BURST_PAUSE_EMPTY,
  BOT_BURST_PAUSE_Q1,
  BOT_BURST_PAUSE_Q2,
  BOT_BURST_PAUSE_Q3,
  BOT_BURST_PAUSE_Q4,
  BULLET_LIFETIME,
  BULLET_RADIUS,
  BULLET_SPEED,
  BULLET_TRAVEL_DISTANCE,
  BURST_PAUSE_EMPTY,
  BURST_PAUSE_Q1,
  BURST_PAUSE_Q2,
  BURST_PAUSE_Q3,
  BURST_SHIP_KILL_GAIN,
  BURST_SHOT_COST,
  BURST_SMALL_ROCK_GAIN,
  FIRE_COOLDOWN,
  FRICTION_COEFFICIENT,
  GLOBE_ROCKS,
  GLOBE_SMALL_SHARE,
  GUN_DISTANCE,
  MAX_DELTA,
  MAX_DURATION,
  MAX_SPEED,
  PLAYER_STARTING_LIVES,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_LARGE_SIZE,
  ROCK_LARGE_SPEED,
  ROCK_LARGE_VALUE,
  ROCK_MEDIUM_RADIUS,
  ROCK_MEDIUM_SIZE,
  ROCK_MEDIUM_SPEED,
  ROCK_MEDIUM_VALUE,
  ROCK_SMALL_RADIUS,
  ROCK_SMALL_SIZE,
  ROCK_SMALL_SPEED,
  ROCK_SMALL_VALUE,
  ROCK_TOTAL_VALUE,
  ROUND_COUNTDOWN,
  SAFE_SPAWN_ROOM,
  SHIP_RADIUS,
  SHIP_REGENERATION_GRACE_PERIOD,
  SHIP_REGENERATION_WAIT_PERIOD,
  SMALL_WORLD_COMPANY_ANGLE,
  SMALL_WORLD_RADIUS,
  SPLIT_BASE_SPEED_WEIGHT,
  SPLIT_HEADING_OFFSET,
  SPLIT_PARENT_INHERITANCE,
  SPLIT_ROLL_DISTANCE,
  SPLIT_SPEED_JITTER,
  SPLIT_SPEED_MAX_FACTOR,
  SPLIT_SPEED_MIN_FACTOR,
  TURN_RATE,
} from './features/engine/constants.js'
// Defaults
export {
  defaultBulletState,
  defaultGameState,
  defaultPlayerState,
  defaultRockState,
  defaultShipState,
} from './features/engine/defaults.js'
// Game time
export { elapsed } from './features/engine/gameTime.js'
export type { EngineHooks } from './features/engine/hooks.js'
// Maths — the places, vectors and rotations in the state
export type { SpatialPoint } from './features/engine/maths/points.js'
export { pointAround } from './features/engine/maths/points.js'
export { Quaternion, Vector3 } from './features/engine/maths/vectors.js'
// Pure geometry & quaternion helpers
export { unitPointToQuaternion } from './features/engine/physics/latLng.js'
export {
  applyAngularFriction,
  clampAngularVelocity,
  getPositionFromQuaternion,
  headingToAngularVelocity,
  integrateAngularVelocity,
  integrateAngularVelocityFast,
} from './features/engine/physics/quaternionPhysics.js'
export type { ShipAxes } from './features/engine/physics/shipAxes.js'
export { getShipAxes } from './features/engine/physics/shipAxes.js'
// Pure read-only player helpers
export { isOpponent } from './features/engine/player/isOpponent.js'
// Pure read-only rock helpers
export { rockAmount, rockSurface } from './features/engine/rock/globeRocks.js'
// Types
export type {
  BulletState,
  BurstFuel,
  CollisionType,
  EngineInstance,
  EngineOptions,
  EntityRef,
  EntityType,
  GameMode,
  GameState,
  PlayerInputState,
  PlayerInputs,
  PlayerState,
  RockState,
  Round,
  RoundScore,
  ShipState,
} from './features/engine/types.js'
export type { World } from './features/engine/world.js'
export {
  angleOn,
  closenessOn,
  createWorld,
  HOME,
  perWorld,
} from './features/engine/world.js'
// Pilots — who presses the keys of a ship
export { createOpponentPilots } from './features/pilot/createOpponentPilots.js'
export type { PilotHabits } from './features/pilot/createRulePilot.js'
export {
  createRulePilot,
  rollHabits,
} from './features/pilot/createRulePilot.js'
export type { Pilot } from './features/pilot/pilot.js'
// Worlds — the catalogue
export type { WorldId } from './features/worlds/worlds.js'
export { isWorldId, WORLDS, worldOf } from './features/worlds/worlds.js'
