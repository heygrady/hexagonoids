/**
 * The camera, and what it sees. It hangs over a point of the globe and looks straight down. Everything here
 * is plain arithmetic on its rotation, so it needs no picture.
 *
 * In the camera's own space it is over the top of the globe. Up on the screen is -z, and right is -x.
 */

import {
  Quaternion,
  ROCK_LARGE_RADIUS,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { easeQuadIn } from 'd3-ease'

import {
  CAMERA_RADIUS,
  MAX_SPEED,
  RADIUS,
  SCREEN_EDGE_BUFFER,
} from '../constants'
import { FIELD_OF_VIEW, NUDGE } from '../render/camera'

export interface View {
  /** Carries the camera from the top of the globe to where it is. */
  rotation: Quaternion
  /** Size of the canvas in CSS pixels. Change it with `resize`. */
  width: number
  height: number
  /** The box round the part of the globe that is in view, before the camera turns. */
  boxMin: Vector3
  boxMax: Vector3
}

export function createView(width: number, height: number): View {
  const view: View = {
    rotation: Quaternion.Identity(),
    width,
    height,
    boxMin: Vector3.Zero(),
    boxMax: Vector3.Zero(),
  }
  lookAt(view, { x: 1, y: 0, z: 0 })
  fitBox(view)
  return view
}

/** Tell the view how large the canvas is. Costs nothing when that has not changed. */
export function resize(view: View, width: number, height: number): void {
  if (width === view.width && height === view.height) return
  // The page hides the canvas. There is nothing to see, and no way to divide by it.
  if (width === 0 || height === 0) return
  view.width = width
  view.height = height
  fitBox(view)
}

/** Put the camera right above a point of the globe. */
export function lookAt(view: View, { x, y, z }: SpatialPoint): void {
  const direction = new Vector3(x, y, z).normalize().subtract(Vector3.Up())
  const flat = Math.hypot(direction.x, direction.z)
  const pitch =
    Math.asin(direction.length() / 2) - Math.atan2(direction.y, flat)
  const yaw = Math.atan2(direction.x, direction.z)
  view.rotation = Quaternion.RotationYawPitchRoll(yaw, pitch, 0)
}

/** The point of the globe right under the camera. */
export function pointUnderCamera(view: View): Vector3 {
  return new Vector3(0, CAMERA_RADIUS, NUDGE)
    .applyRotationQuaternion(view.rotation)
    .normalize()
}

/** A point of the globe, as the camera has it. */
function toCameraSpace(view: View, { x, y, z }: SpatialPoint): Vector3 {
  const q = view.rotation
  const back = new Quaternion(-q.x, -q.y, -q.z, q.w)
  return new Vector3(x, y, z).applyRotationQuaternion(back).scaleInPlace(RADIUS)
}

/** How near to the edges the camera starts to follow, in pixels, on top of `SCREEN_EDGE_BUFFER`. */
const PADDING_X = 150
const PADDING_Y = 100

/** The furthest that the camera turns in a millisecond, in radians. It is a little faster than a ship. */
const TURN_PER_MS = (MAX_SPEED * 1.25) / 1000

/**
 * Turn the camera towards a ship that is near an edge of the screen. The nearer, the faster.
 *
 * `seen` is the last picture. It says how near the ship is to an edge.
 */
export function follow(
  view: View,
  seen: View,
  ship: SpatialPoint,
  milliseconds: number
): void {
  const { width, height } = seen
  const place = toCameraSpace(seen, ship)

  const reach = (CAMERA_RADIUS - place.y) * Math.tan(FIELD_OF_VIEW / 2)
  const across = -place.x / (reach * (width / height))
  const upward = (NUDGE - place.z) / reach
  const screenX = ((1 + across) / 2) * width
  const screenY = ((1 - upward) / 2) * height

  const margin = height * SCREEN_EDGE_BUFFER
  const closest = Math.min(
    screenX - PADDING_X,
    width - screenX - PADDING_X,
    screenY - PADDING_Y,
    height - screenY - PADDING_Y
  )
  const ease = easeQuadIn(Math.max(0, Math.min(1, (margin - closest) / margin)))
  if (ease === 0) return

  // Lean towards the ship, and do not turn round the line to the globe: that keeps the picture upright.
  const { x, z } = toCameraSpace(view, ship)
  const yaw = Math.atan2(x, z - (NUDGE * RADIUS) / CAMERA_RADIUS)
  const turn = TURN_PER_MS * milliseconds
  const pitch = Math.atan2(Math.cos(yaw) * Math.sin(turn), Math.cos(turn))
  const roll = -Math.atan2(Math.sin(yaw) * Math.sin(turn), Math.cos(turn))
  view.rotation = view.rotation
    .multiply(Quaternion.RotationYawPitchRoll(0, pitch * ease, roll * ease))
    .normalize()
}

/** The globe is drawn from flat pieces. Under the corners of the screen they lie this much too low. */
const LOW_RADIUS = RADIUS * 0.9986

/** The box holds the points of the globe under the corners and the middle of the screen. */
function fitBox(view: View): void {
  const slope = Math.tan(FIELD_OF_VIEW / 2)
  const points = [new Vector3(0, RADIUS, 0)]
  for (const across of [-1, 1]) {
    for (const upward of [-1, 1]) {
      const dx = across * slope * (view.width / view.height)
      const dz = upward * slope
      // Where the line from the camera meets the globe, or the plane through its middle.
      const a = dx * dx + dz * dz + 1
      const half = CAMERA_RADIUS / a
      const inside = half * half - (CAMERA_RADIUS ** 2 - LOW_RADIUS ** 2) / a
      const along = inside >= 0 ? half - Math.sqrt(inside) : CAMERA_RADIUS
      const nudge = NUDGE * (1 - along / CAMERA_RADIUS)
      points.push(
        new Vector3(dx * along, CAMERA_RADIUS - along, dz * along + nudge)
      )
    }
  }
  const pick = (choose: (...values: number[]) => number) =>
    new Vector3(
      choose(...points.map(({ x }) => x)),
      choose(...points.map(({ y }) => y)),
      choose(...points.map(({ z }) => z))
    )
  view.boxMin = pick(Math.min)
  view.boxMax = pick(Math.max)
}

/** Room for rounding at the edges of the box. */
const SLACK = 0.001

/**
 * A test for "drawn": whether a point of the globe is in the upright box round the turned box. That is mostly
 * more than what is in view. Only the middle of a thing counts, so a rock can go while a corner of the screen
 * still shows a part of it.
 */
export function createDrawnTest(view: View): (point: SpatialPoint) => boolean {
  const { boxMin, boxMax, rotation } = view
  const corners = Array.from({ length: 8 }, (_, i) =>
    new Vector3(
      i & 1 ? boxMax.x : boxMin.x,
      i & 2 ? boxMax.y : boxMin.y,
      i & 4 ? boxMax.z : boxMin.z
    ).applyRotationQuaternion(rotation)
  )
  const range = (values: number[]) =>
    [
      (Math.min(...values) - SLACK) / RADIUS,
      (Math.max(...values) + SLACK) / RADIUS,
    ] as const
  const [minX, maxX] = range(corners.map(({ x }) => x))
  const [minY, maxY] = range(corners.map(({ y }) => y))
  const [minZ, maxZ] = range(corners.map(({ z }) => z))
  return ({ x, y, z }) =>
    x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ
}

/**
 * Room around the middle of a rock, in the globe's units: the rock itself, and half as much again. The rock is
 * first drawn one frame later, and by then it and the camera have moved a little.
 */
const ROCK_ROOM = ROCK_LARGE_RADIUS * 1.5

/** The camera in its own space, and the way it looks. */
const EYE = new Vector3(0, CAMERA_RADIUS, NUDGE)
const EYE_DISTANCE = EYE.length()
const AHEAD = EYE.scale(-1 / EYE_DISTANCE)
const UPWARD = new Vector3(0, -AHEAD.z, AHEAD.y)

/** Whether the camera would see any of a large rock at a point. */
export function wouldSeeRock(view: View, point: SpatialPoint): boolean {
  const place = toCameraSpace(view, point)

  // Behind the horizon?
  const cosine = Vector3.Dot(place, EYE) / (RADIUS * EYE_DISTANCE)
  const angleFromEye = Math.acos(Math.max(-1, Math.min(1, cosine)))
  const horizon = Math.acos(RADIUS / EYE_DISTANCE)
  if (angleFromEye > horizon + ROCK_ROOM / RADIUS) return false

  // Past an edge of the screen?
  const fromEye = place.subtract(EYE)
  const depth = Vector3.Dot(fromEye, AHEAD)
  const half = FIELD_OF_VIEW / 2
  const halfAcross = Math.atan(Math.tan(half) * (view.width / view.height))
  const pastEdge = (sideways: number, angle: number) =>
    Math.abs(sideways) * Math.cos(angle) - depth * Math.sin(angle)
  return (
    pastEdge(fromEye.x, halfAcross) < ROCK_ROOM &&
    pastEdge(Vector3.Dot(fromEye, UPWARD), half) < ROCK_ROOM
  )
}
