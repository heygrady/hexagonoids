import { type Component, createSignal, Show } from 'solid-js'

import { BackRow } from '../menu/BackRow'
import { useGameScreen } from '../menu/GameScreenProvider'
import { LastScore } from '../menu/LastScore'
import { MenuRow, MenuWord } from '../menu/MenuRow'
import { MenuScreen } from '../menu/MenuScreen'
import { DIFFICULTY_LEVELS, ROCK_LEVELS, SHIP_LEVELS } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { nextWorld } from './campaign'
import { describeNext } from './campaignNews'

/** Before the campaign, and after it. Play is the first row, and goes on where the player was. The rocks can change before any game. */
export const CampaignScreen: Component = () => {
  const { send, campaign, restartCampaign } = useGameScreen()
  const { settings, change } = useSettings()
  /** When all worlds are won, Play begins again anyway. */
  const canStartOver = () => {
    const { won, lost } = campaign()
    return won.length + lost > 0 && nextWorld(campaign()) !== undefined
  }

  return (
    <MenuScreen title="Campaign">
      <p class="game-menu-score">
        <VectorText text={describeNext(campaign())} />
      </p>
      <LastScore />
      <div class="game-menu-rows">
        <MenuRow
          label="Play"
          onChoose={() => send({ type: 'start', game: 'campaign' })}
        />
        <MenuWord
          label="Ships"
          words={SHIP_LEVELS}
          value={settings().campaignShips}
          onChange={(campaignShips) => change({ campaignShips })}
        />
        <MenuWord
          label="Rocks"
          words={ROCK_LEVELS}
          value={settings().campaignRocks}
          onChange={(campaignRocks) => change({ campaignRocks })}
        />
        <MenuWord
          label="Difficulty"
          words={DIFFICULTY_LEVELS}
          value={settings().difficulty}
          onChange={(difficulty) => change({ difficulty })}
        />
        <Show when={canStartOver()}>
          <RestartRow onRestart={restartCampaign} />
        </Show>
        <BackRow />
      </div>
    </MenuScreen>
  )
}

/** Begins at the first world again. That forgets how far the player was, so one key alone does not. */
const RestartRow: Component<{ onRestart: () => void }> = (props) => {
  const [isSure, setIsSure] = createSignal(false)

  return (
    <MenuRow
      label={isSure() ? 'Press again to start over' : 'Start over'}
      onChoose={() => (isSure() ? props.onRestart() : setIsSure(true))}
      // Somewhere else and back again, it asks again.
      onFocus={() => setIsSure(false)}
    />
  )
}
