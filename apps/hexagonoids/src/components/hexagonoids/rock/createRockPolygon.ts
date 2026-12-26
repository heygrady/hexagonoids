import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PolygonMeshBuilder } from '@babylonjs/core/Meshes/polygonMesh'
import type { Scene } from '@babylonjs/core/scene'
import earcut from 'earcut'

import { getCommonMaterial } from '../common/commonMaterial'
import { toVectors } from '../common/toVectors'
import { ROCK_SHAPES } from './rockShapes'

let rockMasters: Mesh[] | null = null

/**
 * Initialize the rock master meshes. This should be called once when the scene is set up.
 * Creates 4 master meshes (one for each rock shape) that will be used to create instances.
 * @param {Scene} scene - The scene
 */
export const initializeRockMasters = (scene: Scene): void => {
  if (rockMasters !== null) {
    return // Already initialized
  }

  rockMasters = ROCK_SHAPES.map(({ outline, holes }, index) => {
    const builder = new PolygonMeshBuilder(
      `rockMaster_${index}`,
      toVectors(outline),
      scene,
      earcut
    )
    for (const hole of holes) builder.addHole(toVectors(hole))

    const master = builder.build()
    master.isVisible = false // Hide the master mesh
    master.material = getCommonMaterial(scene) // Assign shared material

    return master
  })
}

/**
 * Create a rock polygon.
 * @param {Scene} scene - The scene
 * @param {string} id - The rock ID
 * @returns {InstancedMesh} The created rock mesh
 */
export const createRockPolygon = (scene: Scene, id: string): InstancedMesh => {
  // Lazy initialization: create masters on first call if not already initialized
  if (rockMasters === null) {
    initializeRockMasters(scene)
  }

  if (rockMasters == null) {
    throw new Error('Rock masters not initialized')
  }

  const shapeIndex = Math.floor(Math.random() * rockMasters.length)
  const master = rockMasters[shapeIndex]

  // Create an instance of the master mesh
  return master.createInstance(`rock_${id}`)
}
