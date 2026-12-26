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
import { VectorText } from './VectorText'

export const MainMenu: Component = () => {
  const { screen, paused, send, endGame, openTool } = useGameScreen()
  const cameFrom = (event: MainMenuEntry['event']) =>
    event.type === 'open' && event.sub === screen().from

  return (
    <MenuScreen title="Hexagonoids" large>
      <LastScore game="play" />
      <div class="game-menu-rows">
        <For each={mainMenuEntries(paused() ? screen().game : undefined)}>
          {({ label, event }) => (
            <MenuRow
              label={label}
              focusFirst={cameFrom(event)}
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
