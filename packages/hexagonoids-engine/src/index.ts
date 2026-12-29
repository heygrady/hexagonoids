// Collision detection & handling

// Arena — a game on the whole globe, with other ships or without
export { startArena, startOverseer } from './features/engine/arena/arenaGame.js'
export { findFreePlace } from './features/engine/arena/findFreePlace.js'
export { findRoom, type RoomRules } from './features/engine/arena/findRoom.js'
export {
  hasNextRound,
  pointsOf,
  startNextGame,
  startNextRound,
  startWithCountdown,
  winnerOf,
} from './features/engine/arena/rounds.js'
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
export type { EngineInstance } from './features/engine/createGame.js'
// Factory
export { createGame } from './features/engine/createGame.js'
// Copies — keep a game, or start one from there
export type { GameCopy } from './features/engine/copyGame.js'
export { copyGame, startFromCopy } from './features/engine/copyGame.js'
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
// Maths — the places, vectors and rotations in the state
export type { SpatialPoint } from './features/engine/maths/points.js'
export { pointAround } from './features/engine/maths/points.js'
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
export { setOpponents } from './features/engine/player/addOpponents.js'
export { isOpponent } from './features/engine/player/isOpponent.js'
export {
  canRegenerate,
  killPlayer,
  regeneratePlayer,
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
export {
  fillGlobe,
  rockAmount,
  rockSurface,
} from './features/engine/rock/globeRocks.js'
// Ship — actions & setters
export {
  burstPauseMs,
  burstShotLimit,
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
  BurstFuel,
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
