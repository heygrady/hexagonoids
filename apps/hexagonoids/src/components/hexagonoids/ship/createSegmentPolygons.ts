import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PolygonMeshBuilder } from '@babylonjs/core/Meshes/polygonMesh'
import type { Scene } from '@babylonjs/core/scene'
import earcut from 'earcut'

import { getCommonMaterial } from '../common/commonMaterial'
import { toVectors } from '../common/toVectors'
import { SHIP_SHAPES, type ShipLook } from './shipShapes'

const segmentMasters = new Map<ShipLook, Mesh[]>()

/** The meshes that the pieces of all ships with one look are instances of. */
const getSegmentMasters = (scene: Scene, look: ShipLook): Mesh[] => {
  const existing = segmentMasters.get(look)
  if (existing !== undefined) return existing

  const masters = SHIP_SHAPES[look].pieces.map((piece, i) => {
    const master = new PolygonMeshBuilder(
      `segmentMaster_${look}_${i}`,
      toVectors(piece),
      scene,
      earcut
    ).build()
    master.isVisible = false
    master.material = getCommonMaterial(scene)
    return master
  })
  segmentMasters.set(look, masters)
  return masters
}

/**
 * Create the pieces that a ship breaks into.
 * @param {Scene} scene - The scene
 * @param {string} id - The ship ID
 * @param {ShipLook} look - Who flew it
 * @returns {InstancedMesh[]} The created pieces
 */
export const createSegmentPolygons = (
  scene: Scene,
  id: string,
  look: ShipLook = 'player'
): InstancedMesh[] =>
  getSegmentMasters(scene, look).map((master, i) =>
    master.createInstance(`shipSegment${i}_${id}`)
  )
