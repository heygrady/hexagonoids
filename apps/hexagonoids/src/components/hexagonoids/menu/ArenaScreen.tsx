import type { Component } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { LastScore } from './LastScore'
import { MenuNumber, MenuRow, MenuWord } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import {
  FEWEST_OPPONENTS,
  MOST_OPPONENTS,
  POPULATIONS,
  ROCK_LEVELS,
} from './settings'
import { useSettings } from './SettingsProvider'

/**
 * Before a game in the arena, and after it: Play is the first row, so one key starts the next game. Without opponents there are no
 * pilots to choose.
 */
export const ArenaScreen: Component = () => {
  const { send } = useGameScreen()
  const { settings, change } = useSettings()

  return (
    <MenuScreen title="Arena">
      <LastScore />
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
        <MenuWord
          label="Rocks"
          words={ROCK_LEVELS}
          value={settings().rocks}
          onChange={(rocks) => change({ rocks })}
        />
        <MenuWord
          label="Population"
          words={POPULATIONS}
          value={settings().population}
          isOff={settings().opponents === 0}
          onChange={(population) => change({ population })}
        />
        <BackRow />
      </div>
    </MenuScreen>
  )
}
