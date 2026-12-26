import './arenaProgress.css'

import { Portal } from '@solidjs/web'
import { type Component, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useGameScreen } from '../menu/GameScreenProvider'
import { isInArena } from '../menu/screenState'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { arenaProgress } from './useArenaPilots'

/** Such as -1.2, 0.0 and +0.4. */
const withSign = new Intl.NumberFormat('en', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})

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
              <p>
                <VectorText text={`${progress().generations} generations`} />
              </p>
              <p>
                <VectorText
                  text={`AI strength ${withSign.format(progress().strength)}`}
                />
              </p>
            </div>
          </div>
        )}
      </Show>
    </Portal>
  )
}
