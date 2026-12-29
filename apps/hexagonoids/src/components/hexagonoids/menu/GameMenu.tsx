import './menu.css'

import { Portal } from '@solidjs/web'
import { type Component, createEffect, Show } from 'solid-js'

import { CampaignScreen } from '../campaign/CampaignScreen'
import { useCanvasContainer, useInView } from '../canvas/GameCanvas'
import { playMenuTick } from '../sound/menuSounds'
import { ArenaScreen } from './ArenaScreen'
import { GameResult } from './GameResult'
import { useGameScreen } from './GameScreenProvider'
import { HighScoresScreen } from './HighScoresScreen'
import { MainMenu } from './MainMenu'
import { focusFirstRow, pressRowKey } from './menuFocus'
import { OverseerScreen } from './OverseerScreen'
import { PopulationScreen } from './PopulationScreen'
import type { MenuKey } from './routeKey'
import { isFlying } from './screenState'
import { useSettings } from './SettingsProvider'
import { SettingsScreen } from './SettingsScreen'
import { useGameKeys } from './useGameKeys'
import { usePauseWhenAway } from './usePauseWhenAway'

/** Every menu, as HTML over the canvas, and the keyboard for the whole game. */
export const GameMenu: Component = () => {
  const { screen } = useGameScreen()
  const { settings } = useSettings()
  const container = useCanvasContainer()

  let menu: HTMLElement | undefined
  let lastRow: HTMLElement | null = null
  let handleInitials: (key: MenuKey) => void = () => {}
  const takeInitials = (handle: (key: MenuKey) => void) => {
    handleInitials = handle
  }

  useGameKeys(container, (key) => {
    if (key === 'up' || key === 'down') {
      playMenuTick(settings().sound ? settings().soundVolume : 0)
    }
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

  /** Taps and clicks that were meant for the game must not choose anything either. */
  const dropWhileLocked = (event: Event) => {
    if (performance.now() < screen().lockedUntil) event.stopPropagation()
  }

  const isOver = () => screen().phase === 'over'
  const isResult = () => isOver() || screen().sub === 'initials'
  const shows = (sub: string | null) => !isResult() && screen().sub === sub

  return (
    <Portal mount={container}>
      <Show when={!isFlying(screen())}>
        <div
          ref={(element) => {
            menu = element
            // Before any row hears of it.
            element.addEventListener('click', dropWhileLocked, true)
          }}
          role="presentation"
          class={[
            'game-menu',
            {
              'game-menu-on-title': screen().phase === 'title' && !isResult(),
              'game-menu-fading-in': isOver(),
            },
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
          <Show when={shows('campaign')}>
            <CampaignScreen />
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
          <Show when={shows('population')}>
            <PopulationScreen />
          </Show>
          <Show when={isResult()}>
            <GameResult onKeys={takeInitials} />
          </Show>
        </div>
      </Show>
    </Portal>
  )
}
