import './scoreboard.css'

import { Portal } from '@solidjs/web'
import { type Component, createSignal, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useEngine } from '../engine/EngineProvider'
import { onPicture } from '../engine/FrameProvider'
import { VectorText } from '../menu/VectorText'
import { ShipOutline } from '../ship/ShipOutline'
import { areSameLines, type ScoreLine, scoreLines } from './scoreLines'

/**
 * The points of the opponents in the arena, below those of the player.
 *
 * It is a part of the page and not of the picture, so it is sharp at any size. It looks at the game in every picture, and the
 * page changes only when a line does.
 */
export const Scoreboard: Component = () => {
  const container = useCanvasContainer()
  const engine = useEngine()
  let shown: readonly ScoreLine[] = []
  const [lines, setLines] = createSignal(shown)

  onPicture(() => {
    const now = scoreLines(engine.state)
    if (areSameLines(shown, now)) return
    shown = now
    setLines(now)
  })

  return (
    <Portal mount={container}>
      <Show when={lines().length > 0}>
        <div class="scoreboard">
          <ul aria-label="Opponents" style={{ '--lines': lines().length }}>
            <For each={lines()} keyed={false}>
              {(line) => (
                <li class={{ 'scoreboard-away': line().isAway }}>
                  <ShipOutline look={line().look} />
                  <VectorText text={String(line().score)} tabular />
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
    </Portal>
  )
}
