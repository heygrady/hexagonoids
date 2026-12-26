import './arenaStrength.css'

import { Portal } from '@solidjs/web'
import { type Component, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useGameScreen } from '../menu/GameScreenProvider'
import { isInArena } from '../menu/screenState'
import { VectorText } from '../menu/VectorText'
import { arenaStrength } from './useArenaPilots'

/** Such as -1.2, 0.0 and +0.4. */
const withSign = new Intl.NumberFormat('en', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})

/** How good the learning pilots are by now, in a corner of the arena. */
export const ArenaStrength: Component = () => {
  const container = useCanvasContainer()
  const { screen } = useGameScreen()

  return (
    <Portal mount={container}>
      <Show when={isInArena(screen()) && arenaStrength() !== undefined}>
        <div class="arena-strength">
          <p>
            <VectorText
              text={`AI strength ${withSign.format(arenaStrength() ?? 0)}`}
            />
          </p>
        </div>
      </Show>
    </Portal>
  )
}
