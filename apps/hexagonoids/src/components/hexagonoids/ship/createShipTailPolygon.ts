import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PolygonMeshBuilder } from '@babylonjs/core/Meshes/polygonMesh'
import type { Scene } from '@babylonjs/core/scene'
import earcut from 'earcut'

import { getShipMaterial, type ShipLook } from './shipLook'

const shipTailMasters = new Map<ShipLook, Mesh>()

/** The mesh that the flames of all ships with one look are instances of. */
const getShipTailMaster = (scene: Scene, look: ShipLook): Mesh => {
  const existing = shipTailMasters.get(look)
  if (existing !== undefined) return existing

  const builder = new PolygonMeshBuilder(
    `shipTailMaster_${look}`,
    [new Vector2(-24, -16), new Vector2(-56, 0), new Vector2(-24, 16)],
    scene,
    earcut
  )
  builder.addHole([
    new Vector2(-24, -8),
    new Vector2(-40, 0),
    new Vector2(-24, 8),
  ])

  const master = builder.build()
  master.isVisible = false // Hide the master mesh
  master.material = getShipMaterial(scene, look) // Assign shared material
  shipTailMasters.set(look, master)
  return master
}

/**
 * Create a ship tail polygon.
 * @param {Scene} scene - The scene
 * @param {string} id - The ship ID
 * @param {ShipLook} look - Whose ship it is
 * @returns {InstancedMesh} The created ship tail mesh
 */
export const createShipTailPolygon = (
  scene: Scene,
  id: string,
  look: ShipLook = 'player'
): InstancedMesh =>
  getShipTailMaster(scene, look).createInstance(`shipTail_${id}`)
