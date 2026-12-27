import { type Component, For, Show } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { LastScore } from './LastScore'
import {
  DEVELOPER_TOOLS,
  type MainMenuEntry,
  mainMenuEntries,
} from './menuEntries'
import { MenuRow } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { useSettings } from './SettingsProvider'
import { VectorText } from './VectorText'

export const MainMenu: Component = () => {
  const { screen, paused, send, endGame, openTool } = useGameScreen()
  const { settings } = useSettings()
  /** It starts on the screen that was open last. Before that, on the game that was played last. */
  const isFirst = (event: MainMenuEntry['event']) => {
    const opens = event.type === 'open' ? event.sub : null
    const { from } = screen()
    if (from !== null) return opens === from
    return !paused() && opens === settings().lastGame
  }

  return (
    <MenuScreen title="Hexagonoids" large>
      <LastScore game="play" />
      <div class="game-menu-rows">
        <For each={mainMenuEntries(paused() ? screen().game : undefined)}>
          {({ label, event }) => (
            <MenuRow
              label={label}
              focusFirst={isFirst(event)}
              onChoose={() =>
                event.type === 'end-game' ? endGame() : send(event)
              }
            />
          )}
        </For>
      </div>
      <Show when={import.meta.env.DEV && !paused()}>
        <fieldset class="game-menu-tools" aria-label="Developer tools">
          <VectorText text="Developer tools:" />
          <For each={DEVELOPER_TOOLS}>
            {({ label, mode }) => (
              <MenuRow label={label} onChoose={() => openTool(mode)} />
            )}
          </For>
        </fieldset>
      </Show>
    </MenuScreen>
  )
}
