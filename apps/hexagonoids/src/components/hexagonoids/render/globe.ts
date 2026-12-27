/**
 * The faceted ball. It has a file of its own because Node cannot load `quickhull3d`, so only the
 * browser test covers it.
 */

import {
  cellToChildren,
  cellToLatLng,
  cellToVertexes,
  getRes0Cells,
  vertexToLatLng,
} from 'h3-js'
import qh from 'quickhull3d'

import { RADIUS } from '../constants'
import { faceNormal, latLngToPoint, type Point, type Shape } from './shapes'

/** The ball is this much lower than the ground, where things fly. On a small world a gap like Home's would show at the edge. */
const depthOf = (radius: number) => 0.2 * Math.min(1, radius / RADIUS)

/** The points of the ball, from which its faces are made. */
const BALLS = [
  {
    faces: 240,
    points: () => getRes0Cells().map((cell) => cellToLatLng(cell)),
  },
  {
    faces: 720,
    points: () => {
      const cells = getRes0Cells()
      const corners = new Set(cells.flatMap((cell) => cellToVertexes(cell)))
      return [
        ...[...corners].map((corner) => vertexToLatLng(corner)),
        ...cells.map((cell) => cellToLatLng(cell)),
      ]
    },
  },
  {
    faces: 1680,
    points: () =>
      getRes0Cells()
        .flatMap((cell) => cellToChildren(cell, 1))
        .map((cell) => cellToLatLng(cell)),
  },
] as const

/** The ball whose faces are most like the 720 of Home, in size. */
function ballFor(radius: number) {
  const faces = 720 * (radius / RADIUS) ** 2
  const farOff = (ball: { faces: number }) =>
    Math.abs(Math.log(ball.faces / faces))
  return BALLS.reduce((a, b) => (farOff(b) < farOff(a) ? b : a))
}

type Ball = (typeof BALLS)[number]

/** The corners of each face, for each ball. It takes some milliseconds to find them, and they are the same in every size. */
const facesOf = new Map<Ball, number[][]>()

const HOME_BALL = RADIUS - depthOf(RADIUS)

/** The faceted ball under the game: the hull of the largest H3 cells. `radius` is that of the world. */
export function globeShape(radius: number): Shape {
  const ball = ballFor(radius)
  const places = ball.points()
  const pointsAt = (size: number) =>
    places.map(([lat, lng]) => latLngToPoint(lat, lng, size))
  const faces = facesOf.get(ball) ?? qh(pointsAt(HOME_BALL))
  facesOf.set(ball, faces)
  return solidShape(pointsAt(radius - depthOf(radius)), faces)
}

/** A small rock: a ball that is as wide as it is on one side only. */
export function lumpShape(radius: number): Shape {
  const points = LUMP.map(([x, y, z]): Point => [
    x * radius,
    y * radius,
    z * radius,
  ])
  return solidShape(points, qh(points))
}

const LUMP: Point[] = [
  [1, 0.1, 0],
  [0.6, 0.55, 0.3],
  [0.5, 0.35, -0.55],
  [0.55, -0.5, 0.35],
  [0.45, -0.45, -0.5],
  [0, 0.7, -0.1],
  [-0.05, 0.3, 0.72],
  [0, -0.68, 0.05],
  [-0.1, -0.25, -0.75],
  [-0.55, 0.5, -0.35],
  [-0.6, 0.4, 0.4],
  [-0.55, -0.45, 0.4],
  [-0.8, -0.3, -0.25],
  [-0.92, 0.1, 0.1],
]

/** Every face is flat. */
function solidShape(points: Point[], faces: number[][]): Shape {
  const positions: number[] = []
  const normals: number[] = []
  for (const face of faces) {
    const corner = face.map((i) => points[i] ?? [0, 0, 0])
    // The hull turns the other way to what the renderer counts as the front.
    const [a, b, c] = [corner[0], corner[2], corner[1]] as [Point, Point, Point]
    positions.push(...a, ...b, ...c)
    const n = faceNormal(a, b, c)
    normals.push(...n, ...n, ...n)
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  }
}
