/**
 * EXPERIMENT, to be removed. How a component and the renderer share the work.
 *
 * The component runs once. It owns the canvas, the keys and what the page says in words. It makes the
 * renderer after the canvas is on the page, and throws it away with itself. Nothing that changes every
 * frame goes through a signal: the frame reads engine state directly.
 */

import { createSignal, Match, onSettled, Switch } from 'solid-js'

import { ObjectPool } from '../../components/hexagonoids/pool/ObjectPool'
import {
  createRenderer,
  NoWebGpuError,
  type Renderer,
} from '../../components/hexagonoids/render/renderer'
import { createFrame, type GameFrame } from './game'

const KEYS: Record<string, 'left' | 'right' | 'thrust' | 'fire'> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'thrust',
  ArrowDown: 'fire',
  ' ': 'fire',
}

export interface LiteGameProps {
  /** For the comparison: called when the game is ready, with what is inside. */
  onReady?: (inside: Inside) => void
}

export interface Inside {
  frame: GameFrame
  renderer: Renderer
  /** While the game is paused it still draws, but nothing moves. */
  setPaused: (paused: boolean) => void
}

/** Hands out rock shapes in the same order as today's pool, so that the two pictures match. */
function rockShapePool() {
  let made = 0
  const pool = new ObjectPool<{ key: string; shape: number }>({
    maxSize: 11,
    name: 'RockShapes',
    // Today's pool asks for a scene. Nothing here has one.
    getScene: () => null as never,
    createFn: () => ({
      key: `rock${made++}`,
      shape: Math.floor(Math.random() * 4),
    }),
    resetFn: (item) => item,
    disposeFn: () => {},
    keyFn: (item) => item.key,
  })
  return () => {
    const item = pool.acquire()
    return { shape: item.shape, release: () => pool.release(item) }
  }
}

export function LiteGame(props: LiteGameProps) {
  let canvas: HTMLCanvasElement | undefined
  const [status, setStatus] = createSignal<
    'starting' | 'running' | 'no-gpu' | 'failed'
  >('starting')

  onSettled(() => {
    if (canvas === undefined) return
    const inputs = { left: false, right: false, thrust: false, fire: false }
    const frame = createFrame(canvas.clientWidth, canvas.clientHeight, {
      pickRockShape: rockShapePool(),
    })
    let renderer: Renderer | undefined
    let removed = false
    let paused = false

    const onKey = (event: KeyboardEvent) => {
      const input = KEYS[event.key]
      if (input === undefined) return
      event.preventDefault()
      inputs[input] = event.type === 'keydown'
      if (event.type === 'keydown' && frame.state.players.size === 0) {
        inputs[input] = false
        frame.restart()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)

    const fail = (error: unknown) => {
      console.error(error)
      setStatus(error instanceof NoWebGpuError ? 'no-gpu' : 'failed')
    }
    const begin = async (element: HTMLCanvasElement) => {
      const made = await createRenderer(element, fail)
      if (removed) return made.dispose()
      renderer = made
      await made.start((milliseconds) => {
        frame.view.width = element.clientWidth
        frame.view.height = element.clientHeight
        if (!paused) frame.step(inputs, milliseconds)
        frame.write(made.lists)
        made.commit(frame.view.rotation, frame.spot())
      })
      setStatus('running')
      props.onReady?.({
        frame,
        renderer: made,
        setPaused: (value) => {
          paused = value
        },
      })
    }
    begin(canvas).catch(fail)

    return () => {
      removed = true
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      renderer?.dispose()
    }
  })

  return (
    <>
      <canvas ref={(element) => (canvas = element)} tabindex="0" />
      <Switch>
        <Match when={status() === 'no-gpu'}>
          <p>This game needs WebGPU, and this browser does not offer it.</p>
        </Match>
        <Match when={status() === 'failed'}>
          <p>The picture stopped. Load the page again.</p>
        </Match>
      </Switch>
    </>
  )
}
