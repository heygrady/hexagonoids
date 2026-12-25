import { type Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import { BULLET_RADIUS, type SpatialPoint } from '@heygrady/hexagonoids-engine'
import { intersection } from 'martinez-polygon-clipping'

import { RADIUS } from '../constants'
import type { CullableEntry } from '../NodeRegistry'
import { ROCK_1, ROCK_2, ROCK_3, ROCK_4 } from '../rock/createRockPolygon'
import { getShipLook } from '../ship/createShipPolygon'
import { SHIP_SHAPES } from '../ship/shipShapes'

/** A point on the flat sheet. See {@link outlineOnSheet}. */
type SheetPoint = [right: number, forward: number]

// Pre-convert Vector2 polygon definitions to Vector3 on the XZ plane (y=0),
// matching PolygonMeshBuilder's coordinate layout.
const toFlat3D = (outline: Vector2[]): Vector3[] =>
  outline.map((v) => new Vector3(v.x, 0, v.y))

const SHIP_OUTLINES_3D = new Map(
  Object.entries(SHIP_SHAPES).map(([look, { outline }]) => [
    look,
    toFlat3D(outline),
  ])
)

const ROCK_OUTLINES_3D = [
  toFlat3D(ROCK_1),
  toFlat3D(ROCK_2),
  toFlat3D(ROCK_3),
  toFlat3D(ROCK_4),
]

/**
 * Get the outline vertices for a rock mesh based on its master mesh name.
 * Master meshes are named `rockMaster_0` through `rockMaster_3`.
 */
function getRockOutline(rockMesh: AbstractMesh): Vector3[] {
  // InstancedMesh → sourceMesh; regular mesh uses itself
  const source =
    'sourceMesh' in rockMesh
      ? (rockMesh as { sourceMesh: AbstractMesh }).sourceMesh
      : rockMesh
  const match = source.name.match(/rockMaster_(\d+)/)
  const index = match != null ? parseInt(match[1], 10) : 0
  return ROCK_OUTLINES_3D[index] ?? ROCK_OUTLINES_3D[0]
}

/** The outline of a drawn ship. The opponents have other ships than the player. */
const getShipOutline = (shipMesh: AbstractMesh): Vector3[] => {
  const look =
    shipMesh instanceof InstancedMesh ? getShipLook(shipMesh) : 'player'
  return SHIP_OUTLINES_3D.get(look) ?? []
}

/** The three directions that place the flat sheet. `up` goes from the globe's centre to the ship. */
interface Sheet {
  right: Vector3
  up: Vector3
  forward: Vector3
}

/** The sheet that touches the globe under the ship. */
function sheetUnderShip(shipMesh: AbstractMesh): Sheet {
  const worldMatrix = shipMesh.getWorldMatrix()
  return {
    right: Vector3.TransformNormal(Vector3.RightReadOnly, worldMatrix),
    up: worldMatrix.getTranslation(),
    forward: Vector3.TransformNormal(
      Vector3.LeftHandedForwardReadOnly,
      worldMatrix
    ),
  }
}

/** The corners of a mesh, in the world. */
function cornersInWorld(mesh: AbstractMesh, localVertices: Vector3[]) {
  const worldMatrix = mesh.getWorldMatrix()
  return localVertices.map((v) => Vector3.TransformCoordinates(v, worldMatrix))
}

/**
 * Draw an outline on the flat sheet: follow the line from the globe's centre through each corner until it
 * meets the sheet.
 *
 * Seen from the centre, a straight edge stays straight, so two outlines overlap on the sheet exactly when
 * they overlap on the globe. That is not so on a map of latitude and longitude, which tears a shape that
 * crosses the 180-degree line and pulls it out of shape near a pole. The sheet only shows the ship's half
 * of the globe, which is enough: the caller has already checked that the two are close.
 */
function outlineOnSheet(
  corners: Vector3[],
  { right, up, forward }: Sheet
): SheetPoint[] {
  const result: SheetPoint[] = []
  for (const corner of corners) {
    const height = Vector3.Dot(corner, up)
    result.push([
      Vector3.Dot(corner, right) / height,
      Vector3.Dot(corner, forward) / height,
    ])
  }
  // Close the polygon ring (martinez expects first === last)
  if (result.length > 0) {
    result.push(result[0])
  }
  return result
}

/**
 * Ray-casting point-in-polygon test.
 * Returns true if the point is inside the polygon.
 */
function isPointInsidePolygon(
  point: SheetPoint,
  polygon: SheetPoint[]
): boolean {
  let inside = false
  const [px, py] = point
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ix, iy] = polygon[i]
    const [jx, jy] = polygon[j]
    if (iy > py !== jy > py && px < ((jx - ix) * (py - iy)) / (jy - iy) + ix) {
      inside = !inside
    }
  }
  return inside
}

/**
 * Check if polygon1 is completely inside polygon2 by testing
 * whether any vertex of polygon1 lies inside polygon2.
 */
function isPolygonInsidePolygon(
  polygon1: SheetPoint[],
  polygon2: SheetPoint[]
): boolean {
  // Test the first vertex — if it's inside, the whole polygon is
  // (we only get here after martinez found no edge intersection)
  return polygon1.length > 0 && isPointInsidePolygon(polygon1[0], polygon2)
}

/**
 * Whether two outlines on the sheet overlap, using martinez polygon clipping. Babylon's triangle-based
 * `intersectsMesh` is unreliable for flat shapes on a curved surface.
 */
function doOverlap(a: SheetPoint[], b: SheetPoint[]): boolean {
  // Degenerate polygon: fewer than 4 points means the outline couldn't be built.
  // Fail-closed — a missing outline is not a collision.
  if (a.length < 4 || b.length < 4) return false

  try {
    // Martinez expects [polygon] where polygon is array of rings (closed)
    if (intersection([a], [b]).length > 0) return true
    // Fallback: check if one polygon is entirely inside the other
    // (martinez does not report containment as intersection)
    return isPolygonInsidePolygon(a, b) || isPolygonInsidePolygon(b, a)
  } catch (err) {
    // Martinez threw on these polygon inputs — log for debugging and allow the
    // collision so the player isn't silently protected by a bug.
    console.warn('outlineCollisions: martinez threw; allowing collision', err)
    return true
  }
}

/** Whether a drawn ship touches something with these corners in the world. */
function doesShipTouch(shipMesh: AbstractMesh, corners: Vector3[]): boolean {
  const sheet = sheetUnderShip(shipMesh)
  return doOverlap(
    outlineOnSheet(cornersInWorld(shipMesh, getShipOutline(shipMesh)), sheet),
    outlineOnSheet(corners, sheet)
  )
}

export function verifyShipRockCollision(
  { visualNode: ship }: CullableEntry,
  { visualNode: rock }: CullableEntry
): boolean {
  return doesShipTouch(ship, cornersInWorld(rock, getRockOutline(rock)))
}

export function verifyShipShipCollision(
  { visualNode: ship }: CullableEntry,
  { visualNode: other }: CullableEntry
): boolean {
  return doesShipTouch(ship, cornersInWorld(other, getShipOutline(other)))
}

/** A bullet is a disc, and six corners are enough for one this small. */
const BULLET_CORNERS = 6

/** `bullet` is a point on the globe with radius 1. */
export function verifyBulletShipCollision(
  { x, y, z }: SpatialPoint,
  { visualNode: ship }: CullableEntry
): boolean {
  const centre = new Vector3(x, y, z).scaleInPlace(RADIUS)
  const { right, forward } = sheetUnderShip(ship)
  const across = right.normalizeToNew()
  const along = forward.normalizeToNew()
  const corners = Array.from({ length: BULLET_CORNERS }, (_, i) => {
    const angle = (i / BULLET_CORNERS) * Math.PI * 2
    return centre
      .add(across.scale(Math.cos(angle) * BULLET_RADIUS))
      .addInPlace(along.scale(Math.sin(angle) * BULLET_RADIUS))
  })
  return doesShipTouch(ship, corners)
}
