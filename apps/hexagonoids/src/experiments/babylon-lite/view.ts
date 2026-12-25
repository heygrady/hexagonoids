/**
 * EXPERIMENT, to be removed. The camera that follows the ship, and the box that decides what counts
 * as on screen. Plain arithmetic on the camera's rotation: no scene, so it runs in a test.
 */

import { easeQuadIn } from 'd3-ease'

import {
  CAMERA_RADIUS,
  MAX_SPEED,
  RADIUS,
  SCREEN_EDGE_BUFFER,
} from '../../components/hexagonoids/constants'
import type { Rotation } from './instances'
import { Quaternion, Vector3 } from './maths'

export const FIELD_OF_VIEW = 0.8
/** Babylon moves a camera that looks straight down by this much, so that "up" has a meaning. */
export const NUDGE = 0.001

const PADDING_X = 150
const PADDING_Y = 100

export interface View {
  /** Carries the camera from the top of the globe to where it is. */
  rotation: Quaternion
  /** Size of the canvas in CSS pixels. */
  width: number
  height: number
  /** The box round the visible part of the globe, before the camera turns. */
  boxMin: Vector3
  boxMax: Vector3
}

export function createView(width: number, height: number): View {
  const view: View = {
    rotation: Quaternion.Identity(),
    width,
    height,
    boxMin: new Vector3(),
    boxMax: new Vector3(),
  }
  lookAt(view, 1, 0, 0)
  fitBox(view)
  return view
}

/** Put the camera over a point of the globe. */
export function lookAt(view: View, x: number, y: number, z: number): void {
  const [yaw, pitch] = yawPitch(new Vector3(x, y, z).normalize())
  view.rotation = Quaternion.RotationYawPitchRoll(yaw, pitch, 0)
}

function yawPitch(point: Vector3): [yaw: number, pitch: number] {
  const direction = point.subtract(Vector3.Up())
  const flat = Math.sqrt(direction.x * direction.x + direction.z * direction.z)
  return [
    Math.atan2(direction.x, direction.z),
    Math.asin(direction.length() / 2) - Math.atan2(direction.y, flat),
  ]
}

/** Follow the ship: turn towards it when it is near an edge of the screen. */
export function follow(
  view: View,
  ship: { x: number; y: number; z: number },
  milliseconds: number
): void {
  const { width, height } = view
  const local = new Vector3(ship.x, ship.y, ship.z).applyRotationQuaternion(
    inverse(view.rotation)
  )

  // The camera is over the top of its own space and looks down. Right is -x and up is -z.
  const depth = CAMERA_RADIUS - local.y * RADIUS
  const reach = depth * Math.tan(FIELD_OF_VIEW / 2)
  const across = (-local.x * RADIUS) / (reach * (width / height))
  const upward = (-local.z * RADIUS + NUDGE) / reach
  const screenX = ((across + 1) / 2) * width
  const screenY = ((1 - upward) / 2) * height

  const margin = height * SCREEN_EDGE_BUFFER
  const closest = Math.min(
    screenX - PADDING_X,
    width - screenX - PADDING_X,
    screenY - PADDING_Y,
    height - screenY - PADDING_Y
  )
  if (closest >= margin) return
  const ease = easeQuadIn(Math.max(0, Math.min(1, (margin - closest) / margin)))
  if (ease === 0) return

  const [yaw] = yawPitch(local.normalize())
  const turn = ((MAX_SPEED * 1.25) / 1000) * milliseconds
  const target = new Vector3(
    Math.sin(yaw) * Math.sin(turn),
    Math.cos(turn),
    Math.cos(yaw) * Math.sin(turn)
  )
  const roll = -Math.atan2(target.x, target.y)
  const pitch = Math.atan2(target.z, target.y)
  view.rotation = view.rotation.multiply(
    Quaternion.RotationYawPitchRoll(0, pitch * ease, roll * ease)
  )
}

function inverse(q: Rotation): Quaternion {
  return new Quaternion(-q.x, -q.y, -q.z, q.w)
}

/** The box holds the points of the globe under the corners and the middle of the screen. */
export function fitBox(view: View): void {
  const aspect = view.width / view.height
  const slope = Math.tan(FIELD_OF_VIEW / 2)
  const points = [new Vector3(0, RADIUS, 0)]
  for (const across of [-1, 1]) {
    for (const upward of [-1, 1]) {
      const [dx, dz] = [across * slope * aspect, upward * slope]
      // Where the line from the camera meets the globe, or the plane through its middle.
      const a = dx * dx + dz * dz + 1
      const half = CAMERA_RADIUS / a
      const inside =
        half * half - (CAMERA_RADIUS * CAMERA_RADIUS - RADIUS * RADIUS) / a
      const along = inside >= 0 ? half - Math.sqrt(inside) : CAMERA_RADIUS
      points.push(new Vector3(dx * along, CAMERA_RADIUS - along, dz * along))
    }
  }
  const range = (axis: 'x' | 'y' | 'z') => {
    const values = points.map((point) => point[axis])
    return [Math.min(...values), Math.max(...values)] as const
  }
  const [x, y, z] = [range('x'), range('y'), range('z')]
  view.boxMin = new Vector3(x[0], y[0], z[0])
  view.boxMax = new Vector3(x[1], y[1], z[1])
}

/** A test for "on screen": inside the upright box round the turned box, as Babylon does it. */
export function visibleTest(
  view: View
): (x: number, y: number, z: number) => boolean {
  const min = new Vector3(Infinity, Infinity, Infinity)
  const max = new Vector3(-Infinity, -Infinity, -Infinity)
  const { boxMin, boxMax } = view
  for (let i = 0; i < 8; i++) {
    const corner = new Vector3(
      i & 1 ? boxMax.x : boxMin.x,
      i & 2 ? boxMax.y : boxMin.y,
      i & 4 ? boxMax.z : boxMin.z
    ).applyRotationQuaternion(view.rotation)
    for (const axis of ['x', 'y', 'z'] as const) {
      min[axis] = Math.min(min[axis], corner[axis])
      max[axis] = Math.max(max[axis], corner[axis])
    }
  }
  const slack = 0.001
  return (x, y, z) =>
    x * RADIUS >= min.x - slack &&
    x * RADIUS <= max.x + slack &&
    y * RADIUS >= min.y - slack &&
    y * RADIUS <= max.y + slack &&
    z * RADIUS >= min.z - slack &&
    z * RADIUS <= max.z + slack
}
