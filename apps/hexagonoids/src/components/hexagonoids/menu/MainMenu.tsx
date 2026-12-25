import { type Component, For, Show } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { describeGame } from './highScores'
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
  const lastGame = () => {
    const last = screen().lastGame
    return last === null ? '' : describeGame(last)
  }

  return (
    <MenuScreen title="Hexagonoids" large>
      <Show when={lastGame()}>
        <p class="game-menu-score">
          <VectorText text={lastGame()} />
        </p>
      </Show>
      <div class="game-menu-rows">
        <For each={mainMenuEntries(paused())}>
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
