import type { Component } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { LastScore } from './LastScore'
import { MenuNumber, MenuRow, MenuWord } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import {
  DIFFICULTY_LEVELS,
  FEWEST_OPPONENTS,
  MOST_OPPONENTS,
  ROCK_LEVELS,
} from './settings'
import { useSettings } from './SettingsProvider'

/**
 * Before a game in the arena, and after it: Play is the first row, so one key starts the next game. The world is only a choice when
 * the player has won one in the campaign.
 */
export const ArenaScreen: Component = () => {
  const { send, openWorlds, worldOfGame, chooseWorld } = useGameScreen()
  const { settings, change } = useSettings()

  return (
    <MenuScreen title="Arena">
      <LastScore />
      <div class="game-menu-rows">
        <MenuRow
          label="Play"
          onChoose={() => send({ type: 'start', game: 'arena' })}
        />
        <MenuWord
          label="World"
          words={openWorlds()}
          value={worldOfGame('arena')}
          isOff={openWorlds().length === 1}
          onChange={chooseWorld}
        />
        <MenuNumber
          label="Ships"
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
          label="Difficulty"
          words={DIFFICULTY_LEVELS}
          value={settings().difficulty}
          onChange={(difficulty) => change({ difficulty })}
        />
        <BackRow />
      </div>
    </MenuScreen>
  )
}
