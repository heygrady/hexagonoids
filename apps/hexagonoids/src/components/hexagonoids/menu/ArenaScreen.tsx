import type { Component } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { LastScore } from './LastScore'
import { MenuNumber, MenuRow } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import {
  FEWEST_OPPONENTS,
  FEWEST_ROCKS,
  MOST_OPPONENTS,
  MOST_ROCKS,
} from './settings'
import { useSettings } from './SettingsProvider'

/** Before a game in the arena, and after it: Play is the first row, so one key starts the next game. */
export const ArenaScreen: Component = () => {
  const { send } = useGameScreen()
  const { settings, change } = useSettings()

  return (
    <MenuScreen title="Arena">
      <LastScore game="arena" />
      <div class="game-menu-rows">
        <MenuRow
          label="Play"
          onChoose={() => send({ type: 'start', game: 'arena' })}
        />
        <MenuNumber
          label="Opponents"
          value={settings().opponents}
          lowest={FEWEST_OPPONENTS}
          highest={MOST_OPPONENTS}
          onChange={(opponents) => change({ opponents })}
        />
        <MenuNumber
          label="Rocks"
          value={settings().rocks}
          lowest={FEWEST_ROCKS}
          highest={MOST_ROCKS}
          onChange={(rocks) => change({ rocks })}
        />
        <BackRow />
      </div>
    </MenuScreen>
  )
}
