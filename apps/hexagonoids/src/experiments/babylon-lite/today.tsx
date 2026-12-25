/** EXPERIMENT, to be removed. The page that draws the game as it is today, with nothing changed. */
import { EngineStore } from '@babylonjs/core/Engines/engineStore'
import type { SpotLight } from '@babylonjs/core/Lights/spotLight'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import { render } from '@solidjs/web'

import { HexagonoidsCanvas } from '../../components/hexagonoids/HexagonoidsCanvas'

const LISTS: Record<string, string> = {
  rockMaster_0: 'rock0',
  rockMaster_1: 'rock1',
  rockMaster_2: 'rock2',
  rockMaster_3: 'rock3',
  shipMaster: 'ship',
  shipTailMaster: 'tail',
  bulletMaster: 'bullet',
  segmentMaster1: 'segment0',
  segmentMaster2: 'segment1',
  segmentMaster3: 'segment2',
}

const box = document.getElementById('game')
if (box === null) throw new Error('No box for the game')
render(() => <HexagonoidsCanvas enableWebGPU={true} tabindex="0" />, box)

Object.assign(window, {
  dump: () => {
    const scene = EngineStore.LastCreatedScene
    if (scene == null) return null
    const lists: Record<string, number[]> = {}
    let cells = 0
    let triangles = 0
    for (const mesh of scene.meshes) {
      if (!mesh.isEnabled() || !mesh.isVisible) continue
      triangles += (mesh.getTotalIndices() ?? 0) / 3
      const source = (mesh as InstancedMesh).sourceMesh?.name
      const list = source === undefined ? undefined : LISTS[source]
      if (list === undefined) {
        if (mesh.material?.name.startsWith('cellMaterial')) cells++
        continue
      }
      lists[list] = [...(lists[list] ?? []), ...mesh.getWorldMatrix().asArray()]
    }
    const camera = scene.getTransformNodeByName('shipCameraOrigin')
    const q = camera?.rotationQuaternion
    const cull = scene.getMeshByName('box')?.getBoundingInfo().boundingBox
    const spot = scene.getLightByName('spotlight') as SpotLight | null
    return {
      camera: q && { x: q.x, y: q.y, z: q.z, w: q.w },
      box: cull && [cull.minimum.asArray(), cull.maximum.asArray()],
      light: spot && [spot.diffuse.asArray(), spot.intensity],
      cells,
      triangles,
      common: scene.materials
        .filter((m) => /commonMaterial_\d+_commonMaterial$/.test(m.name))
        .map((m) => {
          const { diffuseColor, specularColor, emissiveColor, specularPower } =
            m as StandardMaterial
          return [
            m.name,
            diffuseColor.asArray(),
            specularColor.asArray(),
            emissiveColor.asArray(),
            specularPower,
            m.isFrozen,
          ]
        }),
      users: ['shipMaster', 'rockMaster_0', 'bulletMaster'].map(
        (name) => scene.getMeshByName(name)?.material?.name
      ),
      // What still has the shared material, and so takes the colour of its latitude.
      tinted: scene.meshes
        .filter(
          (mesh) =>
            mesh.isEnabled() &&
            mesh.isVisible &&
            mesh.material?.name.endsWith('_commonMaterial')
        )
        .map((mesh) => (mesh as InstancedMesh).sourceMesh?.name ?? mesh.name),
      meshes: scene.meshes.length,
      materials: scene.materials.length,
      nodes: scene.transformNodes.length,
      lists,
    }
  },
})
