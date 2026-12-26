/** EXPERIMENT, to be removed. The page that draws the game as it is today, with nothing changed. */
import { EngineStore } from '@babylonjs/core/Engines/engineStore'
import { render } from '@solidjs/web'

import { HexagonoidsCanvas } from '../../components/hexagonoids/HexagonoidsCanvas'

const box = document.getElementById('game')
if (box === null) throw new Error('No box for the game')
render(() => <HexagonoidsCanvas enableWebGPU={true} tabindex="0" />, box)

Object.assign(window, {
  /** Something once the game draws. */
  dump: () => {
    const scene = EngineStore.LastCreatedScene
    const origin = scene?.getTransformNodeByName('shipCameraOrigin')
    const q = origin?.rotationQuaternion
    return q && { camera: { x: q.x, y: q.y, z: q.z, w: q.w } }
  },
})
