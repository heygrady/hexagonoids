import './arenaProgress.css'

import { Portal } from '@solidjs/web'
import { type Component, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useGameScreen } from '../menu/GameScreenProvider'
import { isInArena } from '../menu/screenState'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { describeProgress } from './progressWords'
import { arenaProgress } from './useArenaPilots'

/** How far the pilots of the arena are by now, in a corner of it. */
export const ArenaProgress: Component = () => {
  const container = useCanvasContainer()
  const { screen } = useGameScreen()
  const { settings } = useSettings()

  return (
    <Portal mount={container}>
      <Show when={isInArena(screen()) && arenaProgress(settings().opponents)}>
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
