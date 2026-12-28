/**
 * Where things are, as the arrays that the graphics card reads. Each frame empties the lists, fills
 * them straight from the state of the game, and gives them to the renderer. The arrays are made once.
 */

import type { SpatialPoint } from '@heygrady/hexagonoids-engine'

import type { ShipLook } from '../ship/shipShapes'
import { ALL_BODIES, type BodyId } from '../worlds/solarSystem'
import {
  BULLET,
  FLAME_SHAPE,
  ROCKS,
  type Shape,
  type ShipParts,
  SHIPS,
} from './shapes'

export interface Rotation {
  x: number
  y: number
  z: number
  w: number
}

/** One matrix for each time that a shape is drawn. Nothing is drawn when `count` is 0. */
export interface Instances {
  matrices: Float32Array
  count: number
}

/** A colour for each matrix as well: red, green, blue and opacity. */
export interface ColoredInstances extends Instances {
  colors: Float32Array
}

/** One of the other bodies. It is there once or not at all, and its light comes from here. */
export interface BallInstances extends ColoredInstances {
  /** The light on it, and where the camera is, all in its own space. The names are those of the uniforms in `lightShader.ts`. */
  rig: Readonly<Record<string, number | readonly number[]>>
}

/** Every place where one shape is drawn, in the white material that ships and rocks share. */
export interface ShapeInstances extends Instances {
  readonly name: string
  readonly shape: Shape
}

/** A shape drawn with a per-instance RGBA colour (used for ambient rocks and ships on the map). */
export interface ColoredShapeInstances extends ColoredInstances {
  readonly name: string
  readonly shape: Shape
}

/** Everything that changes from one frame to the next, apart from the camera and the light. */
export interface Lists {
  /** One for each shape that a rock can have. */
  readonly rocks: ShapeInstances[]
  /** One for each kind of ship, and one for each of the pieces that it breaks into. */
  readonly ships: Record<
    ShipLook,
    { whole: ShapeInstances; pieces: ShapeInstances[] }
  >
  readonly flames: ShapeInstances
  /** Bullets, and the sparks that look like them. */
  readonly bullets: ShapeInstances
  /** All of the lists above, in one row. */
  readonly white: ShapeInstances[]
  /** The triangles of the lit cells. See `cellMatrices` and `addCell`. */
  readonly cells: ColoredInstances
  /** The triangles of the hud: the score, all words, and the ships beside them. See `frame/lines.ts`. */
  readonly words: ColoredInstances
  /** The triangles of the cells that spawn debug marks in red. Empty in play. */
  readonly markers: Instances
  /** What there is on the map of the worlds. All of it is empty in play. */
  readonly map: MapLists
}

/** These have their colours from here, and not from the lamps, which all shine on one world. */
export interface MapLists {
  /** The world that has the lamps, if its light is not the one of Home. */
  readonly ground: BallInstances
  readonly far: Record<BodyId, BallInstances>
  readonly sun: BallInstances
  /** Circles in thin lines, flat on the ground. See `addCircle`. */
  readonly circles: ColoredInstances
  /** Lit H3 cells under ambient orbiting rocks and ships on playable worlds. */
  readonly cells: ColoredInstances
  /** Ambient rocks orbiting each playable world on the map, coloured per planet and latitude. */
  readonly rocks: ColoredShapeInstances[]
  /** Ambient ships orbiting each playable world on the map, coloured per planet and latitude. */
  readonly ships: Record<ShipLook, ColoredShapeInstances>
  /** All ambient rock and ship lists above, in one row. */
  readonly things: ColoredShapeInstances[]
  /** The triangles of words. */
  readonly signs: ColoredInstances
}

/**
 * Room for each list. A thing that does not fit is left out, so these are more than there can be:
 * - all rocks of a game, should they have the same shape: on Magnus with `max` (144) rocks about 477 large-rock worth,
 *   up to ~1431 if half are medium and half small;
 * - the bullets of the overseer's world, where 60 pilots shoot at most 7 each, and the 6 sparks of each thing that they
 *   hit;
 * - a flame for each of 61 ships;
 * - a few: the player's ship, 12 other ships that look the same and their wreckage;
 * - 2048 cells: more than the 842 of Home, and on Halo and Magnus, which have 5882, more than are lit at a time;
 * - the triangles of the board of the arena, when it is open and has 10 opponents with many points: 1600;
 * - markers for 50 rocks, the ship and 64 places on the border;
 * - circles: 16 orbits, and the rings of Halo;
 * - a name on the map, and a line below it.
 */
const ROOM = {
  rocks: 1536,
  bullets: 1536,
  flames: 128,
  few: 128,
  cells: 12_288,
  words: 3072,
  markers: 1024,
  circles: 32,
  mapCells: 24_576,
  mapRocks: 256,
  mapShips: 64,
  signs: 1024,
}

export function createInstances(room: number): Instances {
  return { matrices: new Float32Array(room * 16), count: 0 }
}

export const createColoredInstances = (room: number): ColoredInstances => ({
  ...createInstances(room),
  colors: new Float32Array(room * 4).fill(1),
})

const createBall = (): BallInstances => ({
  ...createColoredInstances(1),
  rig: {},
})

export function createLists(): Lists {
  const white: ShapeInstances[] = []
  const add = (name: string, shape: Shape, room: number) => {
    const list = { ...createInstances(room), name, shape }
    white.push(list)
    return list
  }
  const addShip = (look: string, { whole, pieces }: ShipParts) => ({
    whole: add(look, whole, ROOM.few),
    pieces: pieces.map((piece, i) => add(`${look}-${i}`, piece, ROOM.few)),
  })
  const mapThings: ColoredShapeInstances[] = []
  const addMapThing = (name: string, shape: Shape, room: number) => {
    const list: ColoredShapeInstances = {
      ...createColoredInstances(room),
      name,
      shape,
    }
    mapThings.push(list)
    return list
  }

  return {
    rocks: ROCKS.map((rock, i) => add(`rock-${i}`, rock, ROOM.rocks)),
    ships: Object.fromEntries(
      Object.entries(SHIPS).map(([look, ship]) => [look, addShip(look, ship)])
    ) as Lists['ships'],
    flames: add('flame', FLAME_SHAPE, ROOM.flames),
    bullets: add('bullet', BULLET, ROOM.bullets),
    white,
    cells: createColoredInstances(ROOM.cells),
    words: createColoredInstances(ROOM.words),
    markers: createInstances(ROOM.markers),
    map: {
      far: Object.fromEntries(
        ALL_BODIES.map((id) => [id, createBall()])
      ) as MapLists['far'],
      sun: createBall(),
      ground: createBall(),
      circles: createColoredInstances(ROOM.circles),
      cells: createColoredInstances(ROOM.mapCells),
      rocks: ROCKS.map((rock, i) =>
        addMapThing(`map-rock-${i}`, rock, ROOM.mapRocks)
      ),
      ships: Object.fromEntries(
        Object.entries(SHIPS).map(([look, { whole }]) => [
          look,
          addMapThing(`map-ship-${look}`, whole, ROOM.mapShips),
        ])
      ) as MapLists['ships'],
      things: mapThings,
      signs: createColoredInstances(ROOM.signs),
    },
  }
}

export function emptyLists({ white, cells, words, markers, map }: Lists): void {
  for (const list of [...white, ...Object.values(map.far), ...map.things]) {
    list.count = 0
  }
  for (const list of [map.ground, map.sun, map.circles, map.cells, map.signs])
    list.count = 0
  cells.count = 0
  words.count = 0
  markers.count = 0
}

/** Add the triangles of a whole cell, from `cellMatrices`. */
export function addTriangles(list: Instances, triangles: Float32Array): void {
  const start = list.count * 16
  if (start + triangles.length > list.matrices.length) return
  list.matrices.set(triangles, start)
  list.count += triangles.length / 16
}

/** Add a lit cell. `opacity` is the share of the full opacity that is left. */
export function addCell(
  list: ColoredInstances,
  triangles: Float32Array,
  opacity: number
): void {
  const first = list.count
  addTriangles(list, triangles)
  for (let i = first; i < list.count; i++) list.colors[i * 4 + 3] = opacity
}

/**
 * Add a circle around a point: `q` turns it, and `yaw` says where it starts. `line` is how thick it is, as a share of half of the
 * screen's height. Of the circle, the angles `before` and `after` the start are left out. `fade` is the share of the light that is
 * lost on the other side, and `front` the share of what is nearer to the camera than the middle. With a `band`, it is no line but a
 * band, which goes so far inwards and outwards, as a share of the radius.
 */
export function addCircle(
  list: ColoredInstances,
  q: Rotation,
  { x, y, z }: SpatialPoint,
  yaw: number,
  radius: number,
  {
    line = 0,
    band = 0,
    fade = 0,
    front = 0,
    before = 0,
    after = 0,
  }: Partial<
    Record<'line' | 'band' | 'fade' | 'front' | 'before' | 'after', number>
  >,
  [red, green, blue, opacity]: readonly [number, number, number, number]
): void {
  const i = list.count
  addInstance(list, q, 0, 0, 0, yaw, radius)
  if (list.count === i) return
  // The second column is free, because the circle is flat. So is the last row.
  list.matrices.set([front, after, before, line, fade], i * 16 + 3)
  list.matrices[i * 16 + 11] = band
  list.matrices.set([x, y, z], i * 16 + 12)
  list.colors.set([red, green, blue, opacity], i * 4)
}

/**
 * Like `addInstance`, shifted by `at` in scene space. Used for ambient objects orbiting distant worlds on the map.
 */
export function addInstanceAt(
  list: Instances,
  q: Rotation,
  at: SpatialPoint,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number
): void {
  const i = list.count
  addInstance(list, q, x, y, z, yaw, scale)
  if (list.count === i) return
  const o = i * 16
  list.matrices[o + 12] = (list.matrices[o + 12] ?? 0) + at.x
  list.matrices[o + 13] = (list.matrices[o + 13] ?? 0) + at.y
  list.matrices[o + 14] = (list.matrices[o + 14] ?? 0) + at.z
}

/**
 * Like `addInstanceAt`, also writing per-instance RGBA color for map ambient rocks and ships.
 */
export function addColoredInstanceAt(
  list: ColoredInstances,
  q: Rotation,
  at: SpatialPoint,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number,
  [red, green, blue, opacity = 1]: readonly [number, number, number, number?]
): void {
  const i = list.count
  addInstanceAt(list, q, at, x, y, z, yaw, scale)
  if (list.count === i) return
  list.colors.set([red, green, blue, opacity], i * 4)
}

/**
 * Add one thing to a list: turned by `yaw`, sized by `scale`, moved to `(x, y, z)`, and then carried
 * round the globe by `q`. A thing on the ground is at `(0, radius, 0)`, with the radius of the world.
 */
export function addInstance(
  list: Instances,
  q: Rotation,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number
): void {
  const m = list.matrices
  const o = list.count * 16
  if (o === m.length) return
  list.count++

  // The three columns of the rotation that q makes.
  const xx = 1 - 2 * (q.y * q.y + q.z * q.z)
  const xy = 2 * (q.x * q.y + q.w * q.z)
  const xz = 2 * (q.x * q.z - q.w * q.y)
  const yx = 2 * (q.x * q.y - q.w * q.z)
  const yy = 1 - 2 * (q.x * q.x + q.z * q.z)
  const yz = 2 * (q.y * q.z + q.w * q.x)
  const zx = 2 * (q.x * q.z + q.w * q.y)
  const zy = 2 * (q.y * q.z - q.w * q.x)
  const zz = 1 - 2 * (q.x * q.x + q.y * q.y)

  const cos = Math.cos(yaw) * scale
  const sin = Math.sin(yaw) * scale
  m[o] = xx * cos - zx * sin
  m[o + 1] = xy * cos - zy * sin
  m[o + 2] = xz * cos - zz * sin
  m[o + 3] = 0
  m[o + 4] = yx * scale
  m[o + 5] = yy * scale
  m[o + 6] = yz * scale
  m[o + 7] = 0
  m[o + 8] = xx * sin + zx * cos
  m[o + 9] = xy * sin + zy * cos
  m[o + 10] = xz * sin + zz * cos
  m[o + 11] = 0
  m[o + 12] = xx * x + yx * y + zx * z
  m[o + 13] = xy * x + yy * y + zy * z
  m[o + 14] = xz * x + yz * y + zz * z
  m[o + 15] = 1
}
