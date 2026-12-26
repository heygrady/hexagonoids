/**
 * EXPERIMENT, to be removed. Today's game, and the same moment from the new frame and the new renderer on a second
 * canvas. `both.html#new` shows the second one. Everything else on the page is the same.
 */
import { render } from '@solidjs/web'

import { HexagonoidsCanvas } from '../../components/hexagonoids/HexagonoidsCanvas'
import { createRenderer } from '../../components/hexagonoids/render/renderer'

const box = document.getElementById('game')
if (box === null) throw new Error('No box for the game')
const mode = new URLSearchParams(location.search).get('mode')
render(
  () => (
    <HexagonoidsCanvas
      enableWebGPU={true}
      initialAppMode={mode === 'observe' ? 'observe' : 'play'}
      tabindex="0"
    />
  ),
  box
)

/** The Vite plugin `shadow` puts `Shadow.tsx` in the place of the sounds. It fills the lists. */
const start = async () => {
  const today = box.querySelector('canvas')
  const { shadow } = window
  if (today === null || shadow === undefined) {
    setTimeout(start, 50)
    return
  }
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { position: 'absolute', inset: '0' })
  const isNew = location.hash === '#new'
  today.style.visibility = isNew ? 'hidden' : 'visible'
  canvas.style.visibility = isNew ? 'visible' : 'hidden'
  today.after(canvas)

  const { frame, lists } = shadow
  const renderer = await createRenderer(canvas, console.error)
  const copy = () => {
    const from = [...lists.white, lists.cells, lists.markers]
    const to = renderer.lists
    for (const [i, list] of [...to.white, to.cells, to.markers].entries()) {
      const source = from[i]
      if (source === undefined) continue
      list.matrices.set(source.matrices)
      list.count = source.count
    }
    to.cells.colors.set(lists.cells.colors)
    renderer.commit(frame.view.rotation, frame.spot)
  }
  await renderer.start(copy)
  Object.assign(window, {
    dump: () => {
      const { x, y, z, w } = frame.view.rotation
      return { camera: { x, y, z, w } }
    },
  })
}
start().catch(console.error)
