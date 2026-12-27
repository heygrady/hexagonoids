import './canvas.css'

import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  type Component,
  createContext,
  createEffect,
  createSignal,
  Match,
  omit,
  onSettled,
  Show,
  Switch,
  useContext,
} from 'solid-js'

import { useFrame, useTick } from '../engine/FrameProvider'
import { resize } from '../frame/view'
import { easeZoom } from '../frame/zoom'
import { useGameScreen } from '../menu/GameScreenProvider'
import {
  createRenderer,
  NoWebGpuError,
  type Renderer,
} from '../render/renderer'
import { IN_VIEW_STEPS, isEnoughInView } from './isEnoughInView'

type Status = 'starting' | 'running' | 'no-webgpu' | 'failed'

interface CanvasContextValue {
  canvas: () => HTMLCanvasElement | undefined
  inView: Accessor<boolean>
}

const CanvasContext = createContext<CanvasContextValue | null>(null)

const useCanvas = (): CanvasContextValue => {
  const context = useContext(CanvasContext)
  if (context == null) throw new Error('useCanvas: must be inside GameCanvas')
  return context
}

/** Whether enough of the game can be seen. It stands still while it cannot. */
export const useInView = (): Accessor<boolean> => useCanvas().inView

/** The element around the canvas. HTML that lies over the game goes in there. */
export const useCanvasContainer = (): HTMLElement => {
  const container = useCanvas().canvas()?.parentElement
  if (container == null) {
    throw new Error('useCanvasContainer: the canvas is not on the page')
  }
  return container
}

export interface GameCanvasProps extends JSX.CanvasHTMLAttributes<HTMLCanvasElement> {
  /** The parts of the game. They are there while it can be drawn. */
  children: JSX.Element
}

/**
 * The canvas, and all that decides when a picture is drawn. The game moves on and is drawn again and again while
 * it is in view and not paused.
 *
 * Solid only hears of what changes rarely. Nothing in a picture is a signal.
 */
export const GameCanvas: Component<GameCanvasProps> = (props) => {
  const frame = useFrame()
  const tick = useTick()
  const { screen, paused } = useGameScreen()
  const [status, setStatus] = createSignal<Status>('starting')
  const [inView, setInView] = createSignal(false)
  let canvas: HTMLCanvasElement | undefined
  let renderer: Renderer | undefined

  const draw = () => {
    if (canvas === undefined || renderer === undefined) return
    resize(frame.view, canvas.clientWidth, canvas.clientHeight)
    frame.fill(renderer.lists)
    renderer.commit(frame.picture)
  }
  const play = (milliseconds: number) => {
    if (canvas === undefined) return
    // The engine asks what is on screen, so the size comes first.
    resize(frame.view, canvas.clientWidth, canvas.clientHeight)
    easeZoom(frame.view, milliseconds)
    frame.map.move(milliseconds, frame.hud.glides)
    tick(milliseconds)
    draw()
  }

  onSettled(() => {
    const element = canvas
    if (element === undefined) return
    let removed = false

    const begin = async () => {
      const made = await createRenderer(element, (error) => {
        // The graphics card went away, and there is no other.
        console.error(error)
        setStatus('failed')
      })
      if (removed) return made.dispose()
      renderer = made
      // Out of view the game does not start, but the page may still show a part of it.
      if (!inView()) made.draw(draw)
      setStatus('running')
    }
    begin().catch((error: unknown) => {
      const isMissing = error instanceof NoWebGpuError
      if (!isMissing) console.error(error)
      setStatus(isMissing ? 'no-webgpu' : 'failed')
    })

    const seen = new IntersectionObserver(
      (entries) => {
        const last = entries.at(-1)
        if (last !== undefined) setInView(isEnoughInView(last))
      },
      { threshold: IN_VIEW_STEPS }
    )
    seen.observe(element)
    // While the game runs, the next picture has the new size anyway.
    const sized = new ResizeObserver(() => renderer?.draw(draw))
    sized.observe(element)

    return () => {
      removed = true
      seen.disconnect()
      sized.disconnect()
      renderer?.dispose()
    }
  })

  createEffect(
    () => ({
      runs: status() === 'running' && inView() && !paused(),
      phase: screen().phase,
    }),
    ({ runs, phase }) => {
      const isCovered = phase === 'paused'
      const makesRoom = isCovered && !frame.hud.isCovered
      frame.hud.isCovered = isCovered
      frame.hud.isAway = phase === 'over'
      if (runs) return renderer?.start(play)
      renderer?.stop()
      // One more picture, with room for the menu.
      if (makesRoom) renderer?.draw(draw)
    }
  )

  // The first world that one enters as the overseer. From there one can fly to the others.
  createEffect(
    () => status() === 'running' && screen().game === 'overseer',
    (isNeeded) => {
      if (isNeeded) renderer?.prepareMap()
    }
  )

  const attributes = omit(props, 'children')
  const context = { canvas: () => canvas, inView }
  return (
    <CanvasContext value={context}>
      <canvas
        {...attributes}
        ref={(element) => {
          canvas = element
        }}
      />
      <Show when={status() === 'running'}>{props.children}</Show>
      <Switch>
        <Match when={status() === 'no-webgpu'}>
          <p class="game-message" role="alert">
            Hexagonoids needs WebGPU, which this browser does not have. Try the
            latest Chrome, Edge, Safari or Firefox.
          </p>
        </Match>
        <Match when={status() === 'failed'}>
          <p class="game-message" role="alert">
            The picture stopped. Load the page again.
          </p>
        </Match>
      </Switch>
    </CanvasContext>
  )
}
