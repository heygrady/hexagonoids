import { type Component, For, Show } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { DEVELOPER_TOOLS, mainMenuEntries } from './menuEntries'
import { MenuRow } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import type { ScreenEvent } from './screenState'
import { VectorText } from './VectorText'

export const MainMenu: Component = () => {
  const { screen, paused, send, openTool } = useGameScreen()
  const cameFrom = (event: ScreenEvent) =>
    event.type === 'open' && event.sub === screen().from

  return (
    <MenuScreen title="Hexagonoids" large={!paused()}>
      <div class="game-menu-rows">
        <For each={mainMenuEntries(paused())}>
          {({ label, event }) => (
            <MenuRow
              label={label}
              focusFirst={cameFrom(event)}
              onChoose={() => send(event)}
            />
          )}
        </For>
      </div>
      <Show when={import.meta.env.DEV}>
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
