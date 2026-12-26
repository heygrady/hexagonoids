import './arenaProgress.css'

import { Portal } from '@solidjs/web'
import { type Component, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useGameScreen } from '../menu/GameScreenProvider'
import { gameWithPilots } from '../menu/screenState'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { describeProgress } from './progressWords'
import { arenaProgress } from './useArenaPilots'

/** How far the pilots are by now, in a corner of the arena and of the overseer's world. */
export const ArenaProgress: Component = () => {
  const container = useCanvasContainer()
  const { screen } = useGameScreen()
  const { settings } = useSettings()
  const pilots = () => {
    const { opponents, ships } = settings()
    const game = gameWithPilots(screen())
    if (game === null) return 0
    return game === 'arena' ? opponents : Number(ships)
  }

  return (
    <Portal mount={container}>
      <Show when={arenaProgress(pilots())}>
        {(progress) => (
          <div class="arena-progress">
            <div>
              <For each={describeProgress(progress())} keyed={false}>
                {(line) => (
                  <p>
                    <VectorText text={line()} />
                  </p>
                )}
              </For>
            </div>
          </div>
        )}
      </Show>
    </Portal>
  )
}
