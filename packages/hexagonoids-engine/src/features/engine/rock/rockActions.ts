import type { RNG } from '@neat-evolution/utils'
import type { SpatialPoint } from '../maths/points.js'
import { Quaternion, Vector3 } from '../maths/vectors.js'

import {
  ROCK_LARGE_SIZE,
  ROCK_LARGE_SPEED,
  ROCK_MEDIUM_SIZE,
  ROCK_MEDIUM_SPEED,
  ROCK_SMALL_SIZE,
  ROCK_SMALL_SPEED,
  SPLIT_BASE_SPEED_WEIGHT,
  SPLIT_HEADING_OFFSET,
  SPLIT_PARENT_INHERITANCE,
  SPLIT_ROLL_DISTANCE,
  SPLIT_SPEED_JITTER,
  SPLIT_SPEED_MAX_FACTOR,
  SPLIT_SPEED_MIN_FACTOR,
} from '../constants.js'
import { defaultRockState } from '../defaults.js'
import { generateId } from '../generateId.js'
import {
  quaternionToUnitPointFastInPlace,
  unitPointToQuaternion,
} from '../physics/latLng.js'
import { headingToAngularVelocity } from '../physics/quaternionPhysics.js'
import type { GameState, RockState } from '../types.js'
import { rockValueForSize } from './rockHelpers.js'

/** On Earth, in radians per second. */
function rockSpeedForSize(size: 0 | 1 | 2): number {
  switch (size) {
    case ROCK_LARGE_SIZE:
      return ROCK_LARGE_SPEED
    case ROCK_MEDIUM_SIZE:
      return ROCK_MEDIUM_SPEED
    case ROCK_SMALL_SIZE:
      return ROCK_SMALL_SPEED
  }
}

/**
 * Spawn a rock at a unit-sphere point with random velocity.
 */
export function spawnRock(
  game: GameState,
  point: SpatialPoint,
  size: 0 | 1 | 2,
  rng: RNG,
  localHeading?: number
): RockState {
  const id = generateId('rock')
  const orientation = unitPointToQuaternion(point.x, point.y, point.z)
  const speed = rockSpeedForSize(size) * game.world.stretch
  const randomHeading = localHeading ?? rng.gen() * Math.PI * 2
  const angularVelocity = headingToAngularVelocity(
    orientation,
    randomHeading,
    speed
  )

  const rock: RockState = {
    ...defaultRockState,
    id,
    orientation,
    x: point.x,
    y: point.y,
    z: point.z,
    angularVelocity,
    size,
    value: rockValueForSize(size),
  }
  game.rocks.set(id, rock)
  return rock
}

/**
 * Remove a rock from the game.
 */
export function destroyRock(game: GameState, rockId: string): void {
  game.rocks.delete(rockId)
}

/**
 * Split a rock into two smaller rocks (or destroy if size 0). The pieces part: each one starts on one side
 * of the rock's path, and turns off to that same side.
 */
export function splitRock(game: GameState, rock: RockState, rng: RNG): void {
  if (rock.size === ROCK_SMALL_SIZE) {
    destroyRock(game, rock.id)
    return
  }

  const { stretch } = game.world
  const newSize = (rock.size - 1) as 0 | 1
  const parentWorldUp = Vector3.Up().applyRotationQuaternion(rock.orientation)
  const parentSpeed = rock.angularVelocity.length()
  // The way the rock was flying. If it stood still, its own forward side.
  const travel =
    parentSpeed > 0.001
      ? Vector3.Cross(rock.angularVelocity, parentWorldUp).normalize()
      : Vector3.Forward().applyRotationQuaternion(rock.orientation)
  const childBaseSpeed = rockSpeedForSize(newSize) * stretch

  for (const side of [-1, 1] as const) {
    // Always push siblings apart with a minimum roll offset. A roll around the path moves a piece to the
    // side. It is negative because a turn of the heading by a positive angle goes the other way.
    const roll = side * SPLIT_ROLL_DISTANCE * (1 + rng.gen() * 0.5) * stretch
    const push = Quaternion.RotationAxis(travel, -roll)
    const childOrientation = push.multiply(rock.orientation)
    childOrientation.normalize()

    // Perturb heading around parent-relative velocity. The push turns the velocity too, so that the piece
    // flies straight on from its new place.
    const headingOffset =
      side * SPLIT_HEADING_OFFSET * (0.45 + rng.gen() * 0.55)
    const offsetRotation = Quaternion.RotationAxis(parentWorldUp, headingOffset)
    const childVelocity = rock.angularVelocity
      .clone()
      .applyRotationQuaternion(offsetRotation)
      .applyRotationQuaternion(push)

    const normalizedVelocity =
      childVelocity.lengthSquared() > 0.000001
        ? childVelocity.normalize()
        : Vector3.Forward()
            .applyRotationQuaternion(childOrientation)
            .normalize()

    const inherited =
      parentSpeed * SPLIT_PARENT_INHERITANCE +
      childBaseSpeed * SPLIT_BASE_SPEED_WEIGHT
    const jitter = (rng.gen() * 2 - 1) * childBaseSpeed * SPLIT_SPEED_JITTER
    const minSpeed = childBaseSpeed * SPLIT_SPEED_MIN_FACTOR
    const maxSpeed = childBaseSpeed * SPLIT_SPEED_MAX_FACTOR
    const clampedSpeed = Math.max(
      minSpeed,
      Math.min(maxSpeed, inherited + jitter)
    )

    const id = generateId('rock')
    const child: RockState = {
      ...defaultRockState,
      id,
      orientation: childOrientation,
      x: 0,
      y: 0,
      z: 0,
      angularVelocity: normalizedVelocity.scale(clampedSpeed),
      size: newSize,
      value: rockValueForSize(newSize),
    }
    quaternionToUnitPointFastInPlace(childOrientation, child)
    game.rocks.set(id, child)
  }

  destroyRock(game, rock.id)
}

/** The heading, for `spawnRock`, that sends a rock from one point to another. */
export function headingTowardPoint(
  spawnPoint: SpatialPoint,
  targetPoint: SpatialPoint
): number {
  const spawnOrientation = unitPointToQuaternion(
    spawnPoint.x,
    spawnPoint.y,
    spawnPoint.z
  )
  const spawnUp = new Vector3(spawnPoint.x, spawnPoint.y, spawnPoint.z)
  const target = new Vector3(targetPoint.x, targetPoint.y, targetPoint.z)
  if (
    spawnUp.lengthSquared() < 0.0000001 ||
    target.lengthSquared() < 0.0000001
  ) {
    return 0
  }
  spawnUp.normalize()
  target.normalize()

  // Project target direction onto spawn tangent plane.
  const targetOnPlane = target.subtract(
    spawnUp.scale(Vector3.Dot(target, spawnUp))
  )
  if (targetOnPlane.lengthSquared() < 0.00001) return 0
  targetOnPlane.normalize()

  const forward = Vector3.Forward().applyRotationQuaternion(spawnOrientation)
  const right = Vector3.Right().applyRotationQuaternion(spawnOrientation)

  return Math.atan2(
    Vector3.Dot(targetOnPlane, right),
    Vector3.Dot(targetOnPlane, forward)
  )
}
