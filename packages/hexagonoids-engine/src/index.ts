// Collision detection & handling

// Arena — a game against other ships
export { startArena } from './features/engine/arena/arenaGame.js'
// Bullet — actions & setters
export {
  destroyBullet,
  expireBullets,
  spawnBullet,
} from './features/engine/bullet/bulletActions.js'
export {
  setAngularVelocity as setBulletAngularVelocity,
  setLocation as setBulletLocation,
} from './features/engine/bullet/bulletSetters.js'
export type { CollisionPair } from './features/engine/collision/index.js'
export {
  canBeHit,
  detectCollisions,
  greatCircleDistance,
  handleCollisions,
} from './features/engine/collision/index.js'
// Constants
export {
  ACCELERATION_RATE,
  ARENA_ENTRY_PERIOD,
  ARENA_KILL_VALUE,
  ARENA_RETURN_PERIOD,
  BULLET_LIFETIME,
  BULLET_RADIUS,
  BULLET_SPEED,
  BULLET_TRAVEL_DISTANCE,
  FIRE_COOLDOWN,
  FRICTION_COEFFICIENT,
  GUN_DISTANCE,
  MAX_DELTA,
  MAX_DURATION,
  MAX_SPEED,
  PLAYER_STARTING_LIVES,
  RADIUS,
  ROCK_AIM_SPREAD,
  ROCK_LARGE_RADIUS,
  ROCK_LARGE_SIZE,
  ROCK_LARGE_SPEED,
  ROCK_LARGE_VALUE,
  ROCK_MEDIUM_RADIUS,
  ROCK_MEDIUM_SIZE,
  ROCK_MEDIUM_SPEED,
  ROCK_MEDIUM_VALUE,
  ROCK_RANGE,
  ROCK_SMALL_RADIUS,
  ROCK_SMALL_SIZE,
  ROCK_SMALL_SPEED,
  ROCK_SMALL_VALUE,
  ROCK_TOTAL_VALUE,
  SHIP_RADIUS,
  SHIP_REGENERATION_GRACE_PERIOD,
  SHIP_REGENERATION_WAIT_PERIOD,
  SPLIT_BASE_SPEED_WEIGHT,
  SPLIT_HEADING_OFFSET,
  SPLIT_PARENT_INHERITANCE,
  SPLIT_ROLL_DISTANCE,
  SPLIT_SPEED_JITTER,
  SPLIT_SPEED_MAX_FACTOR,
  SPLIT_SPEED_MIN_FACTOR,
  TURN_RATE,
  WAVE_FIRST_ROCKS,
  WAVE_LEFTOVER_ROCKS,
  WAVE_MOST_ROCKS,
} from './features/engine/constants.js'
export type { EngineInstance } from './features/engine/createGame.js'
// Factory
export { createGame } from './features/engine/createGame.js'
export type { ManagedSpatialQueries } from './features/engine/createManagedSpatialQueries.js'
// Defaults
export {
  defaultBulletState,
  defaultPlayerState,
  defaultRockState,
  defaultShipState,
} from './features/engine/defaults.js'
// Game time
export { advanceGameTime, elapsed } from './features/engine/gameTime.js'
// ID generation
export { generateId, resetIdCounter } from './features/engine/generateId.js'
export type { EngineHooks } from './features/engine/hooks.js'
// Maths — the vectors and rotations in the state
export { Quaternion, Vector3 } from './features/engine/maths/vectors.js'
// Physics — quaternion spherical movement
export { accelerateShip } from './features/engine/physics/accelerateShip.js'
export { unitPointToQuaternion } from './features/engine/physics/latLng.js'
export { moveBullet } from './features/engine/physics/moveBullet.js'
export { moveRock } from './features/engine/physics/moveRock.js'
export { moveShip } from './features/engine/physics/moveShip.js'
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
export { easeCircleOut, turnShip } from './features/engine/physics/turnShip.js'
// Player — actions & setters
export { isOpponent } from './features/engine/player/isOpponent.js'
export {
  canRegenerate,
  killPlayer,
  regeneratePlayer,
  restartGame,
  scorePlayer,
  startPlayer,
} from './features/engine/player/playerActions.js'
export {
  decrementLives,
  incrementScore,
  setLives,
  setScore,
} from './features/engine/player/playerSetters.js'
export { reseedGame } from './features/engine/player/reseedGame.js'
// Rock — actions & setters
export {
  destroyRock,
  headingTowardPoint,
  spawnRock,
  splitRock,
} from './features/engine/rock/rockActions.js'
export {
  setAngularVelocity as setRockAngularVelocity,
  setLocation as setRockLocation,
  setSize as setRockSize,
} from './features/engine/rock/rockSetters.js'
export type { RockCentre } from './features/engine/rock/rockSupply.js'
export {
  pointAround,
  returnLostRocks,
  spawnWave,
  supplyRocks,
  waveSize,
} from './features/engine/rock/rockSupply.js'
// Ship — actions & setters
export {
  destroyShip,
  fireBullet,
  spawnShip,
} from './features/engine/ship/shipActions.js'
export {
  setAngularVelocity as setShipAngularVelocity,
  setFiredAt as setShipFiredAt,
  setLocation as setShipLocation,
  setYaw as setShipYaw,
} from './features/engine/ship/shipSetters.js'
// Step function — core game loop
export { landShots, step } from './features/engine/step.js'
export type {
  BulletState,
  CollisionType,
  EngineOptions,
  EntityRef,
  EntityType,
  GameMode,
  GameState,
  PlayerInputState,
  PlayerInputs,
  PlayerState,
  RockState,
  ShipState,
} from './features/engine/types.js'
export type {
  QueryCellsOptions,
  QueryEntitiesOptions,
  SpatialBulletEntity,
  SpatialEntityRef,
  SpatialIndexEntity,
  SpatialIndexResolution,
  SpatialPoint,
  SpatialRockEntity,
  SpatialShipEntity,
} from './features/spatial-index/index.js'
// Spatial index
export {
  BUCKET_SYSTEM,
  buildSpatialIndex,
  findBucketXYZ,
  getSpatialBucketCount,
  getSpatialBucketCoveringAngle,
  SpatialIndex,
} from './features/spatial-index/index.js'
// Pilots — who presses the keys of a ship
export { createOpponentPilots } from './features/pilot/createOpponentPilots.js'
export type { PilotHabits } from './features/pilot/createRulePilot.js'
export {
  createRulePilot,
  rollHabits,
} from './features/pilot/createRulePilot.js'
export type { Pilot } from './features/pilot/pilot.js'
