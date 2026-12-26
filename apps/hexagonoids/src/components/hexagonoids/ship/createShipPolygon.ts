// Side-effect import: registers Mesh.createInstance()
import '@babylonjs/core/Meshes/instancedMesh'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PolygonMeshBuilder } from '@babylonjs/core/Meshes/polygonMesh'
import type { Scene } from '@babylonjs/core/scene'
import earcut from 'earcut'

import { getCommonMaterial } from '../common/commonMaterial'
import { toVectors } from '../common/toVectors'
import { SHIP_SHAPES, type ShipLook } from './shipShapes'

// Module-level singletons: InstancedMesh requires its source (master) mesh to
// remain alive for the lifetime of all instances, so a master cannot be
// scoped to a factory closure. They persist across HMR reloads in dev —
// see work-01-app-structure.md for the known limitation.
const shipMasters = new Map<ShipLook, Mesh>()

/** The mesh that all ships with one look are instances of. */
const getShipMaster = (scene: Scene, look: ShipLook): Mesh => {
  const existing = shipMasters.get(look)
  if (existing !== undefined) return existing

  const { outline, holes } = SHIP_SHAPES[look]
  const builder = new PolygonMeshBuilder(
    `shipMaster_${look}`,
    toVectors(outline),
    scene,
    earcut
  )
  for (const hole of holes) builder.addHole(toVectors(hole))

  const master = builder.build()
  master.isVisible = false // Hide the master mesh
  master.material = getCommonMaterial(scene) // Assign shared material
  shipMasters.set(look, master)
  return master
}

/** What a drawn ship looks like. */
export const getShipLook = ({ sourceMesh }: InstancedMesh): ShipLook => {
  for (const [look, master] of shipMasters) {
    if (master === sourceMesh) return look
  }
  return 'player'
}

/**
 * Create a ship polygon.
 * @param {Scene} scene - The scene
 * @param {string} id - The ship ID
 * @param {ShipLook} look - Who flies it
 * @returns {InstancedMesh} The created ship mesh
 */
export const createShipPolygon = (
  scene: Scene,
  id: string,
  look: ShipLook = 'player'
): InstancedMesh => getShipMaster(scene, look).createInstance(`ship_${id}`)
