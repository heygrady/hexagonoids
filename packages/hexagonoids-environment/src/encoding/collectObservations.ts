import type {
  BulletState,
  GameState,
  ManagedSpatialQueries,
  RockState,
  ShipAxes,
  ShipState,
} from '@heygrady/hexagonoids-engine'
import {
  BULLET_RADIUS,
  BULLET_TRAVEL_DISTANCE,
  getShipAxes,
  MAX_SPEED,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
} from '@heygrady/hexagonoids-engine'
import {
  MAX_CLOSING_SPEED,
  SOI_ANGULAR_RADIUS,
  SOI_ARC_DISTANCE,
} from './constants.js'
import {
  BULLET_RANGE_MULTIPLIER,
  BULLET_SLOTS,
  CONE_COUNT,
  ROCKS_PER_CONE,
} from './encodingPresets.js'
import type {
  BulletHit,
  ConeHit,
  ObservationFrame,
} from './observationTypes.js'

// Orthographic distance at bullet range (zero-crossing)
const BULLET_RANGE_ORTHO = Math.sin(
  BULLET_TRAVEL_DISTANCE * BULLET_RANGE_MULTIPLIER
)
// Orthographic distance at hemisphere edge (maximum possible distance)
const MAX_HEMISPHERE_ORTHO = 1.0 // sin(π/2) = 1
// Convert entity radii from world units to unit-sphere angular radians
const UNIT_SHIP_RADIUS = SHIP_RADIUS / RADIUS
const UNIT_ROCK_LARGE_RADIUS = ROCK_LARGE_RADIUS / RADIUS
const UNIT_ROCK_MEDIUM_RADIUS = ROCK_MEDIUM_RADIUS / RADIUS
const UNIT_ROCK_SMALL_RADIUS = ROCK_SMALL_RADIUS / RADIUS
const UNIT_BULLET_RADIUS = BULLET_RADIUS / RADIUS
// Precomputed dot-product threshold for SOI culling.
// cos(SOI_ANGULAR_RADIUS) — rocks with dot product below this are outside SOI.
const SOI_DOT_THRESHOLD = Math.cos(SOI_ANGULAR_RADIUS)
const LIDAR_SLOT_COUNT = CONE_COUNT * ROCKS_PER_CONE

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function requireSpatialQueries(
  spatialQueries: Pick<ManagedSpatialQueries, 'queryRocksNear'> | undefined
): Pick<ManagedSpatialQueries, 'queryRocksNear'> {
  if (spatialQueries == null) {
    throw new Error(
      'collectObservations requires spatialQueries when computing rock perception'
    )
  }
  return spatialQueries
}

/** Where a thing is on the flat sheet under the ship, and how it moves there. */
interface Sighting {
  /** To the right of the ship. */
  localX: number
  /** Ahead of the ship. */
  localY: number
  /** Speed to the right, as seen from the ship (rad/s). */
  velocityRight: number
  /** Speed ahead, as seen from the ship (rad/s). */
  velocityForward: number
}

/**
 * Drop a thing straight down onto the sheet under the ship.
 *
 * An angular velocity is the axis that a thing turns around, not the way it moves.
 * The way it moves is that axis crossed with its place on the globe. The ship's own
 * turn comes off first, so a thing that flies along with the ship stands still.
 */
function sight(
  thing: Pick<RockState | BulletState, 'x' | 'y' | 'z' | 'angularVelocity'>,
  ship: ShipState,
  axes: ShipAxes,
  out: Sighting
): void {
  const { x, y, z, angularVelocity } = thing
  const { forwardX, forwardY, forwardZ, rightX, rightY, rightZ } = axes
  out.localX = x * rightX + y * rightY + z * rightZ
  out.localY = x * forwardX + y * forwardY + z * forwardZ

  const wx = angularVelocity.x - ship.angularVelocity.x
  const wy = angularVelocity.y - ship.angularVelocity.y
  const wz = angularVelocity.z - ship.angularVelocity.z
  const vx = wy * z - wz * y
  const vy = wz * x - wx * z
  const vz = wx * y - wy * x
  out.velocityRight = vx * rightX + vy * rightY + vz * rightZ
  out.velocityForward = vx * forwardX + vy * forwardY + vz * forwardZ
}

/**
 * How close a thing is, from its edge to the ship's: 1 is touching, 0 is as far as a
 * bullet flies, and -1 is a quarter of the globe away.
 */
function proximityOf({ localX, localY }: Sighting, radius: number): number {
  const distance = Math.sqrt(localX * localX + localY * localY)
  const gap = Math.max(0, distance - UNIT_SHIP_RADIUS - radius)
  return gap <= BULLET_RANGE_ORTHO
    ? 1 - gap / BULLET_RANGE_ORTHO
    : -clamp(
        (gap - BULLET_RANGE_ORTHO) /
          (MAX_HEMISPHERE_ORTHO - BULLET_RANGE_ORTHO),
        0,
        1
      )
}

function makeEmptyLidar(): ConeHit[] {
  const lidar = new Array<ConeHit>(LIDAR_SLOT_COUNT)
  for (let i = 0; i < LIDAR_SLOT_COUNT; i++) {
    lidar[i] = {
      proximity: 0,
      bearing: 0,
      velocityX: 0,
      velocityY: 0,
    }
  }
  return lidar
}

function resetLidar(lidar: ConeHit[]): void {
  for (let i = 0; i < LIDAR_SLOT_COUNT; i++) {
    const hit = lidar[i]
    if (hit == null) {
      lidar[i] = {
        proximity: 0,
        bearing: 0,
        velocityX: 0,
        velocityY: 0,
      }
      continue
    }
    hit.proximity = 0
    hit.bearing = 0
    hit.velocityX = 0
    hit.velocityY = 0
  }
  if (lidar.length !== LIDAR_SLOT_COUNT) {
    lidar.length = LIDAR_SLOT_COUNT
  }
}

function makeEmptyBullets(): BulletHit[] {
  const bullets = new Array<BulletHit>(BULLET_SLOTS)
  for (let i = 0; i < BULLET_SLOTS; i++) {
    bullets[i] = {
      proximity: 0,
      bearing: 0,
      velocityX: 0,
      velocityY: 0,
    }
  }
  return bullets
}

function resetBullets(bullets: BulletHit[]): void {
  for (let i = 0; i < BULLET_SLOTS; i++) {
    const hit = bullets[i]
    if (hit == null) {
      bullets[i] = {
        proximity: 0,
        bearing: 0,
        velocityX: 0,
        velocityY: 0,
      }
      continue
    }
    hit.proximity = 0
    hit.bearing = 0
    hit.velocityX = 0
    hit.velocityY = 0
  }
  if (bullets.length !== BULLET_SLOTS) {
    bullets.length = BULLET_SLOTS
  }
}

export function createObservationFrameBuffer(): ObservationFrame {
  return {
    shipAlive: false,
    ship: {
      velocityX: 0,
      velocityY: 0,
    },
    lidar: makeEmptyLidar(),
    bullets: makeEmptyBullets(),
  }
}

/** The direction in half turns: 0 is ahead, 0.5 right, -0.5 left, and ±1 behind. */
function bearingOf({ localX, localY }: Sighting): number {
  return Math.atan2(localX, localY) / Math.PI
}

function coneOf(bearing: number): number {
  return Math.floor(((bearing + 1) / 2) * CONE_COUNT) % CONE_COUNT
}

/** Returns rock radius in unit-sphere angular radians for proximity math. */
function rockRadiusBySize(size: 0 | 1 | 2): number {
  return size === 2
    ? UNIT_ROCK_LARGE_RADIUS
    : size === 1
      ? UNIT_ROCK_MEDIUM_RADIUS
      : UNIT_ROCK_SMALL_RADIUS
}

function writeHit(
  slot: ConeHit | BulletHit,
  proximity: number,
  bearing: number,
  relVelRight: number,
  relVelForward: number
): void {
  slot.proximity = proximity
  slot.bearing = clamp(bearing, -1, 1)
  slot.velocityX = clamp(relVelRight / MAX_CLOSING_SPEED, -1, 1)
  slot.velocityY = clamp(relVelForward / MAX_CLOSING_SPEED, -1, 1)
}

function hasEmptyConeSlot(lidar: ConeHit[], coneIndex: number): boolean {
  const base = coneIndex * ROCKS_PER_CONE
  for (let i = 0; i < ROCKS_PER_CONE; i++) {
    if ((lidar[base + i]?.proximity ?? 0) === 0) return true
  }
  return false
}

function insertConeHit(
  lidar: ConeHit[],
  coneIndex: number,
  proximity: number,
  bearing: number,
  relVelRight: number,
  relVelForward: number
): boolean {
  const base = coneIndex * ROCKS_PER_CONE
  const first = lidar[base]
  if (first == null) return false

  if (proximity > first.proximity) {
    if (ROCKS_PER_CONE > 1) {
      for (let i = ROCKS_PER_CONE - 1; i > 0; i--) {
        const from = lidar[base + i - 1]
        const to = lidar[base + i]
        if (from == null || to == null) continue
        to.proximity = from.proximity
        to.bearing = from.bearing
        to.velocityX = from.velocityX
        to.velocityY = from.velocityY
      }
    }
    writeHit(first, proximity, bearing, relVelRight, relVelForward)
    return true
  }

  for (let i = 1; i < ROCKS_PER_CONE; i++) {
    const slot = lidar[base + i]
    if (slot == null) return false
    if (proximity > slot.proximity) {
      for (let j = ROCKS_PER_CONE - 1; j > i; j--) {
        const from = lidar[base + j - 1]
        const to = lidar[base + j]
        if (from == null || to == null) continue
        to.proximity = from.proximity
        to.bearing = from.bearing
        to.velocityX = from.velocityX
        to.velocityY = from.velocityY
      }
      writeHit(slot, proximity, bearing, relVelRight, relVelForward)
      return true
    }
  }

  return false
}

/**
 * Put a rock into its cone, if it is nearer than a rock that is there. A remembered
 * rock takes only a place that is empty.
 */
function updateConeHit(
  lidar: ConeHit[],
  rock: Sighting,
  rockRadius: number,
  remembered = false
): void {
  const bearing = bearingOf(rock)
  const coneIndex = coneOf(bearing)
  if (remembered && !hasEmptyConeSlot(lidar, coneIndex)) return

  const proximity = proximityOf(rock, rockRadius)
  if (proximity <= -1) return

  insertConeHit(
    lidar,
    coneIndex,
    proximity,
    bearing,
    rock.velocityRight,
    rock.velocityForward
  )
}

export interface RockPerceptionEntry extends Sighting {
  id: string
  inVisionRange: boolean
  radius: number
}

export interface RockPerceptionPrecompute {
  rocks: RockPerceptionEntry[]
  axes: ShipAxes
}

export function buildRockPerceptionPrecompute(
  ship: ShipState,
  spatialQueries?: Pick<ManagedSpatialQueries, 'queryRocksNear'>
): RockPerceptionPrecompute {
  const queries = requireSpatialQueries(spatialQueries)
  const axes = getShipAxes(ship)
  const candidateRocks = queries.queryRocksNear(ship, SOI_ARC_DISTANCE)
  const rocks = candidateRocks.map(({ point, entity }) => {
    const dot = ship.x * point.x + ship.y * point.y + ship.z * point.z
    const rock: RockPerceptionEntry = {
      id: entity.id,
      localX: 0,
      localY: 0,
      velocityRight: 0,
      velocityForward: 0,
      inVisionRange: dot >= SOI_DOT_THRESHOLD,
      radius: rockRadiusBySize(entity.size),
    }
    if (rock.inVisionRange) sight(entity, ship, axes, rock)
    return rock
  })

  return { rocks, axes }
}

/**
 * Populate the ship section of the observation frame.
 * Returns the live ShipState or null if the ship is dead.
 */
function collectShipObservation(
  state: GameState,
  playerId: string,
  frame: ObservationFrame
): ShipState | null {
  const player = state.players.get(playerId)
  const ship =
    player?.shipId != null ? state.ships.get(player.shipId) : undefined

  if (ship == null || !ship.alive) {
    frame.shipAlive = false
    frame.ship.velocityX = 0
    frame.ship.velocityY = 0
    return null
  }

  frame.shipAlive = true
  return ship
}

/** Write the ship's own speed: to its right, and ahead. */
function encodeShipVelocity(
  ship: ShipState,
  axes: ShipAxes,
  frame: ObservationFrame
): void {
  const { x, y, z } = ship.angularVelocity
  // The ship turns around its right side to go ahead, and around its nose to go left.
  const forward = x * axes.rightX + y * axes.rightY + z * axes.rightZ
  const left = x * axes.forwardX + y * axes.forwardY + z * axes.forwardZ
  frame.ship.velocityX = clamp(-left / MAX_SPEED, -1, 1)
  frame.ship.velocityY = clamp(forward / MAX_SPEED, -1, 1)
}

function scanRocks(rocks: RockPerceptionEntry[], lidar: ConeHit[]): void {
  for (const rock of rocks) {
    if (rock.inVisionRange) updateConeHit(lidar, rock, rock.radius)
  }
}

/**
 * Fill empty cones with rocks the agent has previously observed.
 *
 * Step 1: Add all currently visible rock IDs to the memory set.
 * Step 2: Prune destroyed rocks and rocks past the hemisphere.
 * Step 3: For each surviving memory rock not currently in SOI,
 *         project it and fill empty cones with real data.
 */
function scanMemoryRocks(
  state: GameState,
  seenRocks: Set<string>,
  ship: ShipState,
  { rocks, axes }: RockPerceptionPrecompute,
  lidar: ConeHit[]
): void {
  // Step 1: Add visible rocks to memory
  const visibleIds = new Set<string>()
  for (const rock of rocks) {
    if (rock.inVisionRange) {
      seenRocks.add(rock.id)
      visibleIds.add(rock.id)
    }
  }

  // Nothing in memory beyond visible rocks — early out
  if (seenRocks.size === visibleIds.size) return

  const sighting: Sighting = {
    localX: 0,
    localY: 0,
    velocityRight: 0,
    velocityForward: 0,
  }

  // Step 2 & 3: Prune and fill
  for (const rockId of seenRocks) {
    // Skip currently visible rocks (already filled by scanRocks)
    if (visibleIds.has(rockId)) continue

    // Check if rock still exists
    const rock: RockState | undefined = state.rocks.get(rockId)
    if (rock == null) {
      seenRocks.delete(rockId)
      continue
    }

    // Hemisphere check: dot > 0 means rock is on ship's side of the sphere
    const dot = ship.x * rock.x + ship.y * rock.y + ship.z * rock.z
    if (dot <= 0) {
      seenRocks.delete(rockId)
      continue
    }

    sight(rock, ship, axes, sighting)
    updateConeHit(lidar, sighting, rockRadiusBySize(rock.size), true)
  }
}

function scanBullets(
  state: GameState,
  ship: ShipState,
  axes: ShipAxes,
  bullets: BulletHit[]
): void {
  // Oldest first
  const ownBullets: BulletState[] = []
  for (const bullet of state.bullets.values()) {
    if (bullet.playerId === ship.playerId) ownBullets.push(bullet)
  }
  ownBullets.sort((a, b) => (a.firedAt ?? 0) - (b.firedAt ?? 0))

  const sighting: Sighting = {
    localX: 0,
    localY: 0,
    velocityRight: 0,
    velocityForward: 0,
  }
  const count = Math.min(ownBullets.length, BULLET_SLOTS)
  for (let i = 0; i < count; i++) {
    const bullet = ownBullets[i]
    const slot = bullets[i]
    if (bullet == null || slot == null) continue

    // Hemisphere check: dot > 0 means the bullet is on the ship's side of the sphere
    const dot = ship.x * bullet.x + ship.y * bullet.y + ship.z * bullet.z
    if (dot <= 0) continue

    sight(bullet, ship, axes, sighting)
    const proximity = proximityOf(sighting, UNIT_BULLET_RADIUS)
    if (proximity <= -1) continue

    writeHit(
      slot,
      proximity,
      bearingOf(sighting),
      sighting.velocityRight,
      sighting.velocityForward
    )
  }
}

export function collectObservations(
  state: GameState,
  playerId: string,
  frameBuffer?: ObservationFrame,
  rockPerceptionBuffer?: RockPerceptionPrecompute,
  spatialQueries?: Pick<ManagedSpatialQueries, 'queryRocksNear'>,
  seenRocks?: Set<string>
): ObservationFrame {
  const frame = frameBuffer ?? createObservationFrameBuffer()
  if (frameBuffer != null) {
    resetLidar(frame.lidar)
    resetBullets(frame.bullets)
  }
  const ship = collectShipObservation(state, playerId, frame)
  if (ship == null) {
    return frame
  }

  const rockPerception =
    rockPerceptionBuffer ?? buildRockPerceptionPrecompute(ship, spatialQueries)
  const { rocks, axes } = rockPerception

  encodeShipVelocity(ship, axes, frame)

  // Step 1: Fill cones from SOI rocks
  scanRocks(rocks, frame.lidar)

  // Step 2: Manage memory + fill empty cones from remembered rocks
  if (seenRocks != null) {
    scanMemoryRocks(state, seenRocks, ship, rockPerception, frame.lidar)
  }

  // Step 3: Fill bullet slots (oldest first)
  scanBullets(state, ship, axes, frame.bullets)

  return frame
}
