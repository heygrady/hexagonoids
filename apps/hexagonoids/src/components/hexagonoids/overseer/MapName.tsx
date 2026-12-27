import { WORLDS } from '@heygrady/hexagonoids-engine'
import { Portal } from '@solidjs/web'
import { type Component, createSignal } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { onPicture, useFrame } from '../engine/FrameProvider'

/** Tells screen readers which world the camera goes to on the map. `frame/map.ts` draws the name. */
export const MapName: Component = () => {
  const container = useCanvasContainer()
  const { map } = useFrame()
  const [name, setName] = createSignal('')
  onPicture(() => {
    setName(map.isOpen ? WORLDS[map.chosen.id].name : '')
  })

  return (
    <Portal mount={container}>
      <p class="sr-only" role="status">
        {name()}
      </p>
    </Portal>
  )
}
