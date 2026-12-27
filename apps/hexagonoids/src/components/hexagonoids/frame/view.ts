/**
 * The camera, and what it sees. It hangs over a point of the globe and looks straight down. Everything here
 * is plain arithmetic on its rotation, so it needs no picture.
 *
 * In the camera's own space it is over the top of the globe. Up on the screen is -z, and right is -x.
 */

import {
  Quaternion,
  ROCK_LARGE_RADIUS,
  type ShipState,
  type SpatialPoint,
  Vector3,
  type World,
} from '@heygrady/hexagonoids-engine'
import { easeQuadIn } from 'd3-ease'

import { CAMERA_RADIUS, MAX_SPEED, SCREEN_EDGE_BUFFER } from '../constants'
import { FIELD_OF_VIEW, NUDGE, normalDistance, nudgeAt } from '../render/camera'
import { type Lean, moveLean, NO_LEAN, tiltOf } from './lean'
import type { Flight, Zoom } from './zoom'

export interface View {
  /** The globe that it looks at. Change it with `moveTo`. */
  world: World
  /** Carries the camera from the top of the globe to where it is. */
  rotation: Quaternion
  /** How far the camera is from the middle of the globe. Only the picture goes by it, and not the rules of the game. */
  distance: number
  /** Where that distance goes to. */
  zoom: Zoom
  /** The camera is on its way out to the whole globe, or back from there: see `pullBack`. */
  flight: Flight | undefined
  /** How far the camera leans to look ahead of the ship. */
  lean: Lean
  /** Size of the canvas in CSS pixels. Change it with `resize`. */
  width: number
  height: number
  /** The box round the part of the globe that is in view, before the camera turns. */
  boxMin: Vector3
  boxMax: Vector3
  /** Whether the corners of the normal view are past the edge of the globe. They are on a small world, and in a very wide window. */
  showsSky: boolean
}

export function createView(world: World, width: number, height: number): View {
  const view: View = {
    world,
    rotation: Quaternion.Identity(),
    distance: normalDistance(world),
    zoom: 'normal',
    flight: undefined,
    lean: NO_LEAN,
    width,
    height,
    boxMin: Vector3.Zero(),
    boxMax: Vector3.Zero(),
    showsSky: false,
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

/** Look at another world, from its normal distance. */
export function moveTo(view: View, world: World): void {
  view.world = world
  view.zoom = 'normal'
  view.distance = normalDistance(world)
  fitBox(view)
}

/** Put the camera right above a point of the globe, and let it look straight down. */
export function lookAt(view: View, { x, y, z }: SpatialPoint): void {
  const direction = new Vector3(x, y, z).normalize().subtract(Vector3.Up())
  const flat = Math.hypot(direction.x, direction.z)
  const pitch =
    Math.asin(direction.length() / 2) - Math.atan2(direction.y, flat)
  const yaw = Math.atan2(direction.x, direction.z)
  view.rotation = Quaternion.RotationYawPitchRoll(yaw, pitch, 0)
  view.lean = NO_LEAN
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
  return new Vector3(x, y, z)
    .applyRotationQuaternion(back)
    .scaleInPlace(view.world.radius)
}

/**
 * Where a point of the globe is on the screen: 0 is the middle, 1 the right or the top edge. It goes by the normal
 * distance, and by a camera that looks straight down.
 */
function placeOnScreen(view: View, point: SpatialPoint) {
  const place = toCameraSpace(view, point)
  const distance = normalDistance(view.world)
  const reach = (distance - place.y) * Math.tan(FIELD_OF_VIEW / 2)
  return {
    across: -place.x / (reach * (view.width / view.height)),
    upward: (nudgeAt(distance) - place.z) / reach,
  }
}

/** How near to the edges the camera starts to follow, in pixels, on top of `SCREEN_EDGE_BUFFER`. */
const PADDING_X = 150
const PADDING_Y = 100

/** The furthest that the camera turns in a millisecond, in radians of Earth. It is a little faster than a ship. */
const TURN_PER_MS = (MAX_SPEED * 1.25) / 1000

/** On its way to a ship somewhere else, the camera could be there in this many milliseconds, if it did not slow down. */
const TRAVEL_MS = 2000

/**
 * A ship that is further from the middle than this, in radians, is on no screen. It is so even on a small world, where the horizon
 * is in the picture.
 */
const farAway = ({ world }: View) =>
  Math.max(Math.PI / 3, Math.acos(world.radius / normalDistance(world)))

/**
 * Turn the camera towards a ship that is near an edge of the screen. The nearer, the faster. To a ship that is further away
 * it travels faster.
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
  const distance = Math.acos(
    Math.max(-1, Math.min(1, toCameraSpace(seen, ship).y / seen.world.radius))
  )
  const { across, upward } = placeOnScreen(seen, ship)
  const screenX = ((1 + across) / 2) * width
  const screenY = ((1 - upward) / 2) * height

  const margin = height * SCREEN_EDGE_BUFFER
  const closest = Math.min(
    screenX - PADDING_X,
    width - screenX - PADDING_X,
    screenY - PADDING_Y,
    height - screenY - PADDING_Y
  )
  const isFar = distance > farAway(seen)
  const near = Math.max(0, Math.min(1, (margin - closest) / margin))
  const ease = isFar ? 1 : easeQuadIn(near)
  if (ease === 0 || milliseconds === 0) return

  // Move towards the ship, and do not turn round the line to the globe: that keeps the picture upright.
  const { radius, stretch } = view.world
  const { x, z } = toCameraSpace(view, ship)
  const yaw = Math.atan2(x, z - nudgeAt(radius))
  const fastest = Math.max(TURN_PER_MS * stretch, distance / TRAVEL_MS)
  const turn = fastest * milliseconds
  const pitch = Math.atan2(Math.cos(yaw) * Math.sin(turn), Math.cos(turn))
  const roll = -Math.atan2(Math.sin(yaw) * Math.sin(turn), Math.cos(turn))
  view.rotation = view.rotation
    .multiply(Quaternion.RotationYawPitchRoll(0, pitch * ease, roll * ease))
    .normalize()
}

/** A ship that is slower than this share of its top speed does not make the camera lean. */
const LEAN_FROM_SPEED = 0.3

/** From here to the edge the camera leans all the way. A ship at top speed flies about here. */
const LEAN_BY_PLACE = 0.6

/**
 * Lean towards the edge that a ship flies at. The faster it is and the nearer it is to that edge, the further the camera
 * leans. Without a ship it goes back to look straight down.
 */
export function leanAhead(
  view: View,
  ship: Pick<ShipState, 'x' | 'y' | 'z' | 'angularVelocity'> | undefined,
  milliseconds: number
): void {
  const goal = { across: 0, upward: 0 }
  const speed = ship?.angularVelocity.length() ?? 0
  const { radius, stretch } = view.world
  const topSpeed = MAX_SPEED * stretch
  const share = (speed / topSpeed - LEAN_FROM_SPEED) / (1 - LEAN_FROM_SPEED)
  if (ship !== undefined && share > 0) {
    const place = placeOnScreen(view, ship)
    const point = new Vector3(ship.x, ship.y, ship.z)
    const flight = toCameraSpace(
      view,
      Vector3.Cross(ship.angularVelocity, point)
    ).scaleInPlace(1 / (speed * radius))
    const towards = (way: number, at: number) => {
      const near = (at * Math.sign(way)) / LEAN_BY_PLACE
      return way * Math.min(1, share) * Math.max(0, Math.min(1, near))
    }
    goal.across = towards(-flight.x, place.across)
    goal.upward = towards(-flight.z, place.upward)
  }
  view.lean = moveLean(view.lean, goal, milliseconds)
}

/** How the camera is turned about its own place, for a view from any distance. */
export const tiltAt = (view: View): Quaternion =>
  tiltOf(
    view.lean,
    Math.asin(view.world.radius / view.distance),
    view.width / view.height
  )

/** The globe is drawn from flat pieces. Under the corners of the screen they lie this much too low. */
const LOW = 0.9986

/** The box holds the points of the globe under the corners and the middle of the screen. */
function fitBox(view: View): void {
  const slope = Math.tan(FIELD_OF_VIEW / 2)
  const { radius } = view.world
  const distance = normalDistance(view.world)
  const points = [new Vector3(0, radius, 0)]
  view.showsSky = false
  for (const across of [-1, 1]) {
    for (const upward of [-1, 1]) {
      const dx = across * slope * (view.width / view.height)
      const dz = upward * slope
      // Where the line from the camera meets the globe, or the plane through its middle.
      const a = dx * dx + dz * dz + 1
      const half = distance / a
      const inside = half * half - (distance ** 2 - (radius * LOW) ** 2) / a
      if (inside < 0) view.showsSky = true
      const along = inside >= 0 ? half - Math.sqrt(inside) : distance
      const nudge = nudgeAt(distance - along)
      points.push(new Vector3(dx * along, distance - along, dz * along + nudge))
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

/** Whether something is drawn: a thing around a point of the globe, and the radius of it in the globe's units. */
export type DrawnTest = (point: SpatialPoint, radius: number) => boolean

/**
 * A test for "drawn". Everything of which a part can be in view is, and also what is in the upright box round the
 * turned box. At the normal distance that is mostly more than what is in view. A cell that is lit there still glows when
 * the camera comes. Nothing behind the horizon is, or it would shine through the globe.
 */
export function createDrawnTest(view: View): DrawnTest {
  const { boxMin, boxMax, rotation, showsSky, world } = view
  const corners = Array.from({ length: 8 }, (_, i) =>
    new Vector3(
      i & 1 ? boxMax.x : boxMin.x,
      i & 2 ? boxMax.y : boxMin.y,
      i & 4 ? boxMax.z : boxMin.z
    ).applyRotationQuaternion(rotation)
  )
  const range = (values: number[]) =>
    [
      (Math.min(...values) - SLACK) / world.radius,
      (Math.max(...values) + SLACK) / world.radius,
    ] as const
  const [minX, maxX] = range(corners.map(({ x }) => x))
  const [minY, maxY] = range(corners.map(({ y }) => y))
  const [minZ, maxZ] = range(corners.map(({ z }) => z))
  const isInBox = ({ x, y, z }: SpatialPoint) =>
    x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ
  const isInSight = createSight(view)
  if (!showsSky) {
    return (point, radius) => isInBox(point) || isInSight(point, radius)
  }
  const isInFront = createHorizonTest(view)
  return (point, radius) =>
    isInFront(point, radius) && (isInBox(point) || isInSight(point, radius))
}

/** Cells that the camera sees flatter than this (the cosine of the angle) stand out from the globe, against the sky. */
const FLAT = 0.25

/** How much of the light in a cell is left at a point: all of it, and less and less near the horizon. */
export function createHorizonFade(view: View): (point: SpatialPoint) => number {
  const { distance, world } = view
  const { radius } = world
  const eye = pointUnderCamera(view)
  return (point) => {
    const depth =
      distance * Vector3.Dot(eye, new Vector3(point.x, point.y, point.z))
    const away = Math.sqrt(distance ** 2 + radius ** 2 - 2 * radius * depth)
    return Math.max(0, Math.min(1, (depth - radius) / away / FLAT))
  }
}

/** Whether the camera would see any of a large rock at a point, from its normal distance. */
export const wouldSeeRock = (view: View, point: SpatialPoint): boolean =>
  createSight({ ...view, distance: normalDistance(view.world) })(
    point,
    ROCK_LARGE_RADIUS
  )

/** A test for what the player sees now: the middle of it is in the picture, from the distance that the camera really has. */
export function createSeenTest(view: View): (point: SpatialPoint) => boolean {
  const isInSight = createSight(view)
  return (point) => isInSight(point, 0)
}

/** The camera in its own space at its normal distance from Earth, and the way it looks from anywhere. */
const EYE = new Vector3(0, CAMERA_RADIUS, NUDGE)
const AHEAD = EYE.scale(-1 / EYE.length())
const UPWARD = new Vector3(0, -AHEAD.z, AHEAD.y)
const ACROSS = new Vector3(-1, 0, 0)

/**
 * Room around a thing: its radius, and half as much again. It is first drawn one frame later, and by then it and the
 * camera have moved a little.
 */
const ROOM = 1.5

/** A test for "a part of it is on this side of the horizon". */
function createHorizonTest(view: View): DrawnTest {
  const { radius: globe } = view.world
  const eye = EYE.scale(view.distance / CAMERA_RADIUS).applyRotationQuaternion(
    view.rotation
  )
  const eyeDistance = eye.length()
  const horizon = Math.acos(globe / eyeDistance)
  return ({ x, y, z }, radius) => {
    const cosine = (x * eye.x + y * eye.y + z * eye.z) / eyeDistance
    return cosine >= Math.cos(horizon + (radius * ROOM) / globe)
  }
}

/** A test for "a part of it can be in view": behind no horizon, and past no edge of the screen. */
function createSight(view: View): DrawnTest {
  const half = FIELD_OF_VIEW / 2
  const halfAcross = Math.atan(Math.tan(half) * (view.width / view.height))
  const pastEdge = (sideways: number, depth: number, angle: number) =>
    Math.abs(sideways) * Math.cos(angle) - depth * Math.sin(angle)

  const isInFront = createHorizonTest(view)
  const ownEye = EYE.scale(view.distance / CAMERA_RADIUS)
  const tilt = tiltAt(view)
  const ahead = AHEAD.applyRotationQuaternion(tilt)
  const upward = UPWARD.applyRotationQuaternion(tilt)
  const across = ACROSS.applyRotationQuaternion(tilt)

  return (point, radius) => {
    // Most of the world is behind the horizon, so look at that first.
    if (!isInFront(point, radius)) return false

    const reach = radius * ROOM
    const fromEye = toCameraSpace(view, point).subtract(ownEye)
    const depth = Vector3.Dot(fromEye, ahead)
    return (
      pastEdge(Vector3.Dot(fromEye, across), depth, halfAcross) < reach &&
      pastEdge(Vector3.Dot(fromEye, upward), depth, half) < reach
    )
  }
}
