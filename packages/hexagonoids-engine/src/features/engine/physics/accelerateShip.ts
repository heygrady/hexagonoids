import { Quaternion, Vector3 } from '../maths/vectors.js'

import {
  ACCELERATION_RATE,
  FRICTION_COEFFICIENT,
  MAX_DURATION,
  MAX_SPEED,
} from '../constants.js'
import type { ShipState } from '../types.js'

import { clampAngularVelocity } from './quaternionPhysics.js'
import { getShipAxes } from './shipAxes.js'

/**
 * Easing function: quad out — t * (2 - t)
 * Equivalent to d3-ease easeQuadOut.
 */
const easeQuadOut = (t: number): number => t * (2 - t)

function getThrustAxisQuaternion(ship: ShipState): Vector3 {
  const worldUp = Vector3.Up().applyRotationQuaternion(ship.orientation)
  const localHeadingRotation = Quaternion.RotationAxis(Vector3.Up(), ship.yaw)
  const localHeading =
    Vector3.Forward().applyRotationQuaternion(localHeadingRotation)
  const worldHeading = localHeading.applyRotationQuaternion(ship.orientation)
  return Vector3.Cross(worldUp, worldHeading)
}

/** To push a ship forward is to turn it around the axis on its right. */
function getThrustAxisFast(ship: ShipState): Vector3 {
  const { rightX, rightY, rightZ } = getShipAxes(ship)
  return new Vector3(rightX, rightY, rightZ)
}

export function getThrustAccelerationQuaternion(
  ship: ShipState,
  accelMagnitude: number
): Vector3 {
  const axis = getThrustAxisQuaternion(ship)
  const axisLen = axis.length()
  if (axisLen < 0.00001) {
    return Vector3.Zero()
  }
  return axis.scale(accelMagnitude / axisLen)
}

export function getThrustAccelerationFast(
  ship: ShipState,
  accelMagnitude: number
): Vector3 {
  const axis = getThrustAxisFast(ship)
  const axisLen = axis.length()
  if (axisLen < 0.00001) {
    return Vector3.Zero()
  }
  return axis.scale(accelMagnitude / axisLen)
}

function applyThrustAcceleration(
  ship: ShipState,
  accelMagnitude: number,
  useFastThrust: boolean
): void {
  const acceleration = useFastThrust
    ? getThrustAccelerationFast(ship, accelMagnitude)
    : getThrustAccelerationQuaternion(ship, accelMagnitude)
  ship.angularVelocity.addInPlace(acceleration)
}

/**
 * Accelerate the ship by applying thrust in the direction it's facing.
 * Mutates `ship.angularVelocity`.
 *
 * @param ship - The ship state to mutate
 * @param thrusting - Whether the ship is currently thrusting
 * @param dtMs - Time delta in milliseconds
 * @param duration - Milliseconds of continuous acceleration (for easing). Pass 0 on first frame.
 * @param stretch - Of the world that it flies on
 */
export const accelerateShip = (
  ship: ShipState,
  thrusting: boolean,
  dtMs: number,
  duration: number,
  useFastThrust: boolean = true,
  stretch: number = 1
): void => {
  if (thrusting) {
    // Ease acceleration from 50% to 100% over MAX_DURATION
    const t = Math.min(Math.max(duration / MAX_DURATION, 0), 1)
    const et = easeQuadOut(t)
    const halfRate = ACCELERATION_RATE / 1000 / 2
    const accelMagnitude = (et * halfRate + halfRate) * dtMs * stretch

    if (accelMagnitude > 0) {
      applyThrustAcceleration(ship, accelMagnitude, useFastThrust)
    }
  }

  // Apply friction when not thrusting
  if (!thrusting && ship.angularVelocity.length() > 0) {
    const dragFactor = Math.exp(-FRICTION_COEFFICIENT * (dtMs / 1000))
    ship.angularVelocity.scaleInPlace(dragFactor)
  }

  // Clamp to max speed
  ship.angularVelocity = clampAngularVelocity(
    ship.angularVelocity,
    MAX_SPEED * stretch
  )
}
