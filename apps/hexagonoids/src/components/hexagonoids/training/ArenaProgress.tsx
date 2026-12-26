import { Portal } from '@solidjs/web'
import { type Component, createEffect, createMemo, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useFrame } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { gameWithPilots } from '../menu/screenState'
import { useSettings } from '../menu/SettingsProvider'
import { describeProgress } from './progressWords'
import { arenaProgress } from './useArenaPilots'

/**
 * How far the pilots are by now, for a corner of the arena and of the overseer's world. `frame/corner.ts` draws it. Here are the
 * words, also for screen readers.
 */
export const ArenaProgress: Component = () => {
  const container = useCanvasContainer()
  const frame = useFrame()
  const { screen } = useGameScreen()
  const { settings } = useSettings()
  const pilots = () => {
    const { opponents, ships } = settings()
    const game = gameWithPilots(screen())
    if (game === null) return 0
    return game === 'arena' ? opponents : Number(ships)
  }
  const lines = createMemo(() => {
    const progress = arenaProgress(pilots())
    return progress === undefined ? [] : describeProgress(progress)
  })
  createEffect(lines, (all) => {
    frame.hud.corner = all
  })

  return (
    <Portal mount={container}>
      <Show when={lines().length > 0 && screen().phase !== 'over'}>
        <div class="sr-only">
          <For each={lines()} keyed={false}>
            {(line) => <p>{line()}</p>}
          </For>
        </div>
      </Show>
    </Portal>
  )
}
