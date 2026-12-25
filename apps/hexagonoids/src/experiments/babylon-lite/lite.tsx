/** EXPERIMENT, to be removed. The page that draws the game with Babylon Lite. */
import { render } from '@solidjs/web'

import type { Rotation } from './instances'
import { LiteGame } from './LiteGame'
import { Quaternion } from './maths'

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
      tinted={new URLSearchParams(location.search).has('tinted')}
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
            const lists = Object.entries(renderer.lists).map(([name, list]) => [
              name,
              Array.from(list.matrices.subarray(0, list.count * 16)),
            ])
            const { view, state, latitude } = frame
            const { boxMin, boxMax, rotation } = view
            return {
              camera: {
                x: rotation.x,
                y: rotation.y,
                z: rotation.z,
                w: rotation.w,
              },
              box: [boxMin, boxMax].map(({ x, y, z }) => [x, y, z]),
              light: [latitude.color, latitude.intensity],
              cells: renderer.cells.count,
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
