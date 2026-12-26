/** EXPERIMENT, to be removed. The page that draws the game with Babylon Lite. `?opponents=10` is an arena. */
import { render } from '@solidjs/web'

import { LiteGame } from './LiteGame'

const box = document.getElementById('game')
if (box === null) throw new Error('No box for the game')
const opponents = Number(
  new URLSearchParams(location.search).get('opponents') ?? 0
)
render(
  () => (
    <LiteGame
      opponents={opponents}
      onReady={({ view }) => {
        Object.assign(window, {
          dump: () => {
            const { x, y, z, w } = view.rotation
            return { camera: { x, y, z, w } }
          },
        })
      }}
    />
  ),
  box
)
