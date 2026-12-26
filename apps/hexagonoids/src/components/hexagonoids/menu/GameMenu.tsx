import './menu.css'

import { Portal } from '@solidjs/web'
import { type Component, createEffect, Show } from 'solid-js'

import { useCanvasContainer, useInView } from '../canvas/GameCanvas'
import { ArenaScreen } from './ArenaScreen'
import { useGameScreen } from './GameScreenProvider'
import { HighScoresScreen } from './HighScoresScreen'
import { InitialsScreen } from './InitialsScreen'
import { MainMenu } from './MainMenu'
import { focusFirstRow, pressRowKey } from './menuFocus'
import { OverseerScreen } from './OverseerScreen'
import type { MenuKey } from './routeKey'
import { isFlying } from './screenState'
import { SettingsScreen } from './SettingsScreen'
import { useGameKeys } from './useGameKeys'
import { usePauseWhenAway } from './usePauseWhenAway'

/** Every menu, as HTML over the canvas, and the keyboard for the whole game. */
export const GameMenu: Component = () => {
  const { screen } = useGameScreen()
  const container = useCanvasContainer()

  let menu: HTMLElement | undefined
  let lastRow: HTMLElement | null = null
  let handleInitials: (key: MenuKey) => void = () => {}

  useGameKeys(container, (key) => {
    if (screen().sub === 'initials') handleInitials(key)
    else if (menu !== undefined) pressRowKey(menu, key, lastRow)
  })

  usePauseWhenAway()

  // Out of view, the game leaves the keyboard to the page.
  createEffect(useInView(), (inView) => {
    if (!inView) lastRow?.blur()
    else if (document.activeElement === document.body) {
      if (lastRow?.isConnected) lastRow.focus({ preventScroll: true })
      else if (menu !== undefined) focusFirstRow(menu)
    }
  })

  const shows = (sub: string | null) => screen().sub === sub

  return (
    <Portal mount={container}>
      <Show when={!isFlying(screen())}>
        <div
          ref={(element) => {
            menu = element
          }}
          role="presentation"
          class={[
            'game-menu',
            { 'game-menu-on-title': screen().phase === 'title' },
          ]}
          onFocusIn={(event) => {
            if (event.target instanceof HTMLElement) lastRow = event.target
          }}
          // A click beside a row must not take the focus away from it.
          onMouseDown={(event) => event.preventDefault()}
        >
          {/* `keyed` makes a new menu, which starts on its first row, when a
              paused game ends. */}
          <Show when={shows(null) && screen().phase} keyed>
            <MainMenu />
          </Show>
          <Show when={shows('arena')}>
            <ArenaScreen />
          </Show>
          <Show when={shows('overseer')}>
            <OverseerScreen />
          </Show>
          <Show when={shows('high-scores')}>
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
