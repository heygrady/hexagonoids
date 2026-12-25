import { Vector2 } from '@babylonjs/core/Maths/math.vector'
// Side-effect import: registers Mesh.createInstance()
import '@babylonjs/core/Meshes/instancedMesh'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PolygonMeshBuilder } from '@babylonjs/core/Meshes/polygonMesh'
import type { Scene } from '@babylonjs/core/scene'
import earcut from 'earcut'

import { getShipMaterial, type ShipLook } from './shipLook'

export const SHIP_POLYGON = [
  new Vector2(-40, 32),
  new Vector2(56, 0),
  new Vector2(-40, -32),
  new Vector2(-24, -16),
  new Vector2(-24, 16),
]

export const SHIP_HOLE_POLYGON = [
  new Vector2(-16, 14),
  new Vector2(32, 0),
  new Vector2(-16, -14),
]

// Module-level singletons: InstancedMesh requires its source (master) mesh to
// remain alive for the lifetime of all instances, so a master cannot be
// scoped to a factory closure. They persist across HMR reloads in dev —
// see work-01-app-structure.md for the known limitation.
const shipMasters = new Map<ShipLook, Mesh>()

/** The mesh that all ships with one look are instances of. */
const getShipMaster = (scene: Scene, look: ShipLook): Mesh => {
  const existing = shipMasters.get(look)
  if (existing !== undefined) return existing

  const builder = new PolygonMeshBuilder(
    `shipMaster_${look}`,
    SHIP_POLYGON,
    scene,
    earcut
  )
  builder.addHole(SHIP_HOLE_POLYGON)

  const master = builder.build()
  master.isVisible = false // Hide the master mesh
  master.material = getShipMaterial(scene, look) // Assign shared material
  shipMasters.set(look, master)
  return master
}

/**
 * Create a ship polygon.
 * @param {Scene} scene - The scene
 * @param {string} id - The ship ID
 * @param {ShipLook} look - Whose ship it is
 * @returns {InstancedMesh} The created ship mesh
 */
export const createShipPolygon = (
  scene: Scene,
  id: string,
  look: ShipLook = 'player'
): InstancedMesh => getShipMaster(scene, look).createInstance(`ship_${id}`)
