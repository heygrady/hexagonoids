/**
 * EXPERIMENT, to be removed. How a component and the renderer share the work.
 *
 * The component runs once. It owns the canvas, the keys and what the page says in words. It makes the
 * renderer after the canvas is on the page, and throws it away with itself. Nothing that changes every
 * frame goes through a signal: the frame reads engine state directly.
 */

import {
  createGame,
  createOpponentPilots,
  createRulePilot,
  MAX_DELTA,
  restartGame,
  startArena,
} from '@heygrady/hexagonoids-engine'
import { createSignal, Match, onSettled, Switch } from 'solid-js'

import { DEFAULT_PLAYER_ID } from '../../components/hexagonoids/constants'
import {
  createFrame,
  type GameFrame,
} from '../../components/hexagonoids/frame/frame'
import { resize } from '../../components/hexagonoids/frame/view'
import {
  createRenderer,
  NoWebGpuError,
  type Renderer,
} from '../../components/hexagonoids/render/renderer'

const KEYS: Record<string, 'left' | 'right' | 'thrust' | 'fire'> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'thrust',
  ArrowDown: 'fire',
  ' ': 'fire',
}

export interface LiteGameProps {
  /** 0 is Play, and more is the arena. */
  opponents: number
  /** For the measurements: called when the first picture is there. */
  onReady?: (frame: GameFrame) => void
}

export function LiteGame(props: LiteGameProps) {
  let canvas: HTMLCanvasElement | undefined
  const [status, setStatus] = createSignal<
    'starting' | 'running' | 'no-gpu' | 'failed'
  >('starting')

  onSettled(() => {
    if (canvas === undefined) return
    const inputs = { left: false, right: false, thrust: false, fire: false }
    const game = createGame()
    const flyOpponents = createOpponentPilots(() => createRulePilot(game.rng))
    const frame = createFrame(game, canvas.clientWidth, canvas.clientHeight)
    const start = () => {
      const { opponents } = props
      game.mutate((state) => {
        if (opponents === 0) restartGame(state, DEFAULT_PLAYER_ID, game.rng)
        else startArena(state, DEFAULT_PLAYER_ID, opponents, game.rng)
      })
      frame.startGame()
    }
    let renderer: Renderer | undefined
    let removed = false

    const onKey = (event: KeyboardEvent) => {
      const input = KEYS[event.key]
      if (input === undefined) return
      event.preventDefault()
      inputs[input] = event.type === 'keydown'
      const isOver =
        game.state.players.size === 0 || game.state.endedAt !== null
      if (event.type === 'keydown' && isOver) {
        inputs[input] = false
        start()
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
        resize(frame.view, element.clientWidth, element.clientHeight)
        const keys = {
          ...flyOpponents(game.state),
          [DEFAULT_PLAYER_ID]: inputs,
        }
        game.tick(keys, Math.min(milliseconds, MAX_DELTA), frame.hooks)
        frame.fill(made.lists)
        made.commit(frame.view.rotation, frame.spot)
      })
      setStatus('running')
      props.onReady?.(frame)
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
