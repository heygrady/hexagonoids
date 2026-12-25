/**
 * EXPERIMENT, to be removed. The faceted ball. It has a file of its own because Node cannot load
 * `quickhull3d`, so tests stay away from it.
 */

import {
  cellToLatLng,
  cellToVertexes,
  getRes0Cells,
  vertexToLatLng,
} from 'h3-js'
import qh from 'quickhull3d'

import { faceNormal, latLngToPoint, type Point, type Shape } from './shapes'

/** The hull of the largest H3 cells: the faceted ball under the game. */
export function globeShape(radius: number): Shape {
  const cells = getRes0Cells()
  const corners = new Set(cells.flatMap((cell) => cellToVertexes(cell)))
  const points = [
    ...[...corners].map((corner) => vertexToLatLng(corner)),
    ...cells.map((cell) => cellToLatLng(cell)),
  ].map(([lat, lng]) => latLngToPoint(lat, lng, radius))

  const positions: number[] = []
  const normals: number[] = []
  for (const face of qh(points)) {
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
