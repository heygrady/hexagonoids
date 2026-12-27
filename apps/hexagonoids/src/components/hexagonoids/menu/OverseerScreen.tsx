import type { Component } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { MenuRow, MenuWord } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { ROCK_LEVELS, SHIP_COUNTS } from './settings'
import { useSettings } from './SettingsProvider'

/** Before the player goes to the overseer's world. Another choice changes the world that is there, and starts no new one. */
export const OverseerScreen: Component = () => {
  const { send } = useGameScreen()
  const { settings, change } = useSettings()

  return (
    <MenuScreen title="Overseer">
      <div class="game-menu-rows">
        <MenuRow
          label="Play"
          onChoose={() => send({ type: 'start', game: 'overseer' })}
        />
        <MenuWord
          label="Ships"
          words={SHIP_COUNTS}
          value={settings().ships}
          onChange={(ships) => change({ ships })}
        />
        <MenuWord
          label="Rocks"
          words={ROCK_LEVELS}
          value={settings().overseerRocks}
          onChange={(overseerRocks) => change({ overseerRocks })}
        />
        <BackRow />
      </div>
    </MenuScreen>
  )
}
