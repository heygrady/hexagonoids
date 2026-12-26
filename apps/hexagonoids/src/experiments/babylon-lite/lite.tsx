/** EXPERIMENT, to be removed. The page that draws the game with Babylon Lite. */
import { Quaternion } from '@heygrady/hexagonoids-engine'
import { render } from '@solidjs/web'

import type { Rotation } from '../../components/hexagonoids/render/instances'
import { LiteGame } from './LiteGame'

declare global {
  interface Window {
    clock: { redraw: () => void }
  }
}

const box = document.getElementById('game')
if (box === null) throw new Error('No box for the game')
render(
  () => (
    <LiteGame
      onReady={({ frame, renderer, setPaused }) => {
        Object.assign(window, {
          /** Draw the same moment from another camera, without moving the game on. */
          redrawFrom: (q: Rotation) => {
            const { view } = frame
            const own = view.rotation
            view.rotation = new Quaternion(q.x, q.y, q.z, q.w)
            setPaused(true)
            window.clock.redraw()
            setPaused(false)
            view.rotation = own
          },
          dump: () => {
            const lists = Object.entries(renderer.lists.shapes).map(
              ([name, list]) => [
                name,
                Array.from(list.matrices.subarray(0, list.count * 16)),
              ]
            )
            const { view, state } = frame
            const { color, intensity } = frame.spot()
            const { boxMin, boxMax, rotation } = view
            return {
              camera: {
                x: rotation.x,
                y: rotation.y,
                z: rotation.z,
                w: rotation.w,
              },
              box: [boxMin, boxMax].map(({ x, y, z }) => [x, y, z]),
              light: [color, intensity],
              cells: renderer.lists.cells.count,
              now: state.now,
              score: state.players.values().next().value?.score,
              lists: Object.fromEntries(lists),
            }
          },
        })
      }}
    />
  ),
  box
)
