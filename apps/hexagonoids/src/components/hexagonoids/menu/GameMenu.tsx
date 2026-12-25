import './menu.css'

import { type Component, createSignal, onCleanup, Show } from 'solid-js'
import { Portal } from 'solid-js/web'

import { useScene, useSceneStore } from '../../solid-babylon/hooks/useScene'
import { GameOverScreen } from './GameOverScreen'
import { useGameScreen } from './GameScreenProvider'
import { HighScoresScreen } from './HighScoresScreen'
import { InitialsScreen } from './InitialsScreen'
import { MainMenu } from './MainMenu'
import { focusFirstRow, pressRowKey } from './menuFocus'
import type { MenuKey } from './routeKey'
import { isFlying } from './screenState'
import { SettingsScreen } from './SettingsScreen'
import { useGameKeys } from './useGameKeys'
import { usePauseWhenAway } from './usePauseWhenAway'

/** Every menu, as HTML over the canvas, and the keyboard for the whole game. */
export const GameMenu: Component = () => {
  const { screen } = useGameScreen()
  const container = useScene().getEngine().getRenderingCanvas()?.parentElement
  if (container == null) {
    throw new Error('GameMenu: the canvas is not on the page')
  }

  const [menu, setMenu] = createSignal<HTMLElement>()
  let lastRow: HTMLElement | null = null
  let handleInitials: (key: MenuKey) => void = () => {}

  useGameKeys(container, (key) => {
    const open = menu()
    if (screen().sub === 'initials') handleInitials(key)
    else if (open !== undefined) pressRowKey(open, key, lastRow)
  })

  usePauseWhenAway()

  // Out of view, the game leaves the keyboard to the page.
  const [$scene] = useSceneStore()
  onCleanup(
    $scene.listen(({ running }) => {
      if (!running) lastRow?.blur()
      else if (document.activeElement === document.body) {
        const open = menu()
        if (lastRow?.isConnected) lastRow.focus({ preventScroll: true })
        else if (open !== undefined) focusFirstRow(open)
      }
    })
  )

  const shows = (sub: string | null) => screen().sub === sub
  const hasNewScore = () => screen().newRow !== null

  return (
    <Portal mount={container}>
      <Show when={!isFlying(screen())}>
        <div
          ref={setMenu}
          role="presentation"
          class="game-menu"
          classList={{ 'game-menu-on-title': screen().phase === 'title' }}
          onFocusIn={(event) => {
            if (event.target instanceof HTMLElement) lastRow = event.target
          }}
          // A click beside a row must not take the focus away from it.
          onMouseDown={(event) => event.preventDefault()}
        >
          <Show
            when={
              shows(null) && screen().phase === 'game-over' && !hasNewScore()
            }
          >
            <GameOverScreen />
          </Show>
          <Show when={shows(null) && screen().phase !== 'game-over'}>
            <MainMenu />
          </Show>
          <Show when={shows('high-scores') || hasNewScore()}>
            <HighScoresScreen />
          </Show>
          <Show when={shows('settings')}>
            <SettingsScreen />
          </Show>
          <Show when={shows('initials')}>
            <InitialsScreen
              onKeys={(handle) => {
                handleInitials = handle
              }}
            />
          </Show>
        </div>
      </Show>
    </Portal>
  )
}
