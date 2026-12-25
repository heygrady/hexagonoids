import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { type Component, createEffect, onCleanup } from 'solid-js'
import { useScene } from '../../solid-babylon/hooks/useScene'
import { getCommonMaterial } from '../common/commonMaterial'
import { updateText } from '../hud/createTextMesh'
import { useUI } from '../UI'

/** Shows the mute key and whether sound is on, in the lower left corner. */
export const SoundHint: Component<{ on: boolean }> = (props) => {
  const scene = useScene()
  const hudNode = useUI()

  const createHint = (text: string) => {
    const node = new TransformNode('soundHint', scene)
    node.parent = hudNode
    node.position = new Vector3(1.03, 0, 0.54)
    node.scaling.setAll(0.05)
    updateText(node, text, 'left')
    for (const mesh of node.getChildMeshes()) {
      mesh.material = getCommonMaterial(scene, {
        emissiveColor: new Color3(0.8, 0.8, 0.8),
      })
    }
    onCleanup(() => node.dispose())
    return node
  }

  const onHint = createHint('M: Sound on')
  const offHint = createHint('M: Sound off')

  createEffect(() => {
    onHint.setEnabled(props.on)
    offHint.setEnabled(!props.on)
  })

  return null
}
