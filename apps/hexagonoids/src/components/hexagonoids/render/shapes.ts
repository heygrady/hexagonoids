/**
 * Triangles for every shape in the game, as plain arrays.
 *
 * Every flat shape lies on y = 0 and faces up, and every solid is flat shaded.
 */

import earcut from 'earcut'
import { cellToLatLng, cellToVertexes, vertexToLatLng } from 'h3-js'

import fontData from '../hud/AsteroidsFont.json'
import { ROCK_SHAPES } from '../rock/rockShapes'
import { FLAME, SHIP_SHAPES, type ShipLook } from '../ship/shipShapes'
import type { Outline } from '../types'

export interface Shape {
  positions: Float32Array
  normals: Float32Array
  indices: Uint32Array
}

export type Point = [x: number, y: number, z: number]

/** A flat shape from an outline and its holes. */
export function flatShape(outline: Outline, holes: Outline[] = []): Shape {
  const flat: number[] = []
  const holeStarts: number[] = []
  const positions: number[] = []
  const normals: number[] = []
  for (const [i, ring] of [outline, ...holes].entries()) {
    if (i > 0) holeStarts.push(flat.length / 2)
    for (const [x, y] of ring) {
      flat.push(x, y)
      positions.push(x, 0, y)
      normals.push(0, 1, 0)
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(earcut(flat, holeStarts, 2)),
  }
}

/** The six-sided disc that bullets and sparks use. */
export function bulletShape(): Shape {
  const ring: Array<[number, number]> = []
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    ring.push([Math.cos(angle), Math.sin(angle)])
  }
  return flatShape(ring)
}

/** A digit of the score. The font draws y up and x right; on screen those are -z and -x. */
export function digitShape(digit: string): { shape: Shape; advance: number } {
  const glyph = (fontData.glyphs as Record<string, { ha: number; o: string }>)[
    digit
  ]
  if (glyph === undefined) throw new Error(`No glyph for ${digit}`)
  const rings: Array<Array<[number, number]>> = []
  const words = glyph.o.trim().split(' ')
  for (let i = 0; i < words.length;) {
    const word = words[i++]
    if (word !== 'm' && word !== 'l') continue
    if (word === 'm') rings.push([])
    rings
      .at(-1)
      ?.push([
        Number(words[i++]) / -fontData.resolution,
        Number(words[i++]) / -fontData.resolution,
      ])
  }
  const outer = rings.filter((ring) => signedArea(ring) <= 0)
  const holes = rings.filter((ring) => signedArea(ring) > 0)
  const [outline, inside] = outer.length > 0 ? [outer, holes] : [holes, []]
  if (outline[0] === undefined) throw new Error(`Empty glyph for ${digit}`)
  return {
    shape: flatShape(outline[0], inside),
    advance: glyph.ha / fontData.resolution,
  }
}

function signedArea(ring: Array<[number, number]>): number {
  let sum = 0
  for (const [i, [x, y]] of ring.entries()) {
    const [px, py] = ring.at(i - 1) ?? [0, 0]
    sum += px * y - x * py
  }
  return sum / 2
}

const RAD = Math.PI / 180

export function latLngToPoint(lat: number, lng: number, radius: number): Point {
  const cosLat = Math.cos(lat * RAD)
  return [
    radius * cosLat * Math.cos(lng * RAD),
    radius * Math.sin(lat * RAD),
    radius * cosLat * Math.sin(lng * RAD),
  ]
}

/** Points out of the front of a triangle, as Babylon works it out. */
export function faceNormal(a: Point, b: Point, c: Point): Point {
  const [ux, uy, uz] = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const [vx, vy, vz] = [c[0] - b[0], c[1] - b[1], c[2] - b[2]]
  const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

/** One triangle. A matrix per instance stretches it over any triangle, with its normal. */
export function triangleShape(): Shape {
  return {
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]),
    normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
    indices: new Uint32Array([0, 1, 2]),
  }
}

/** The matrices that lay `triangleShape` over the top of one H3 cell: 6 triangles, or 5. */
export function cellMatrices(cell: string, radius: number): Float32Array {
  const [lat, lng] = cellToLatLng(cell)
  const centre = latLngToPoint(lat, lng, radius)
  const corners = cellToVertexes(cell).map((corner) => {
    const [cornerLat, cornerLng] = vertexToLatLng(corner)
    return latLngToPoint(cornerLat, cornerLng, radius)
  })
  const out = new Float32Array(corners.length * 16)
  for (let i = 0; i < corners.length; i++) {
    let a = corners[i] ?? centre
    let b = corners[(i + 1) % corners.length] ?? centre
    let n = faceNormal(centre, a, b)
    // Face away from the middle of the globe.
    if (n[0] * centre[0] + n[1] * centre[1] + n[2] * centre[2] < 0) {
      ;[a, b] = [b, a]
      n = faceNormal(centre, a, b)
    }
    const x = [a[0] - centre[0], a[1] - centre[1], a[2] - centre[2], 0]
    const z = [b[0] - centre[0], b[1] - centre[1], b[2] - centre[2], 0]
    out.set([...x, ...n, 0, ...z, ...centre, 1], i * 16)
  }
  return out
}

type Outlined = { outline: Outline; holes: Outline[] }
const fromOutline = ({ outline, holes }: Outlined) => flatShape(outline, holes)

export const ROCKS: Shape[] = ROCK_SHAPES.map(fromOutline)

/** A ship, and the pieces that it breaks into. */
export interface ShipParts {
  whole: Shape
  pieces: Shape[]
}

export const SHIPS = Object.fromEntries(
  Object.entries(SHIP_SHAPES).map(([look, ship]) => [
    look,
    {
      whole: fromOutline(ship),
      pieces: ship.pieces.map((piece) => flatShape(piece)),
    },
  ])
) as Record<ShipLook, ShipParts>

export const FLAME_SHAPE = fromOutline(FLAME)

export const BULLET = bulletShape()

export const DIGITS = Array.from('0123456789', digitShape)
