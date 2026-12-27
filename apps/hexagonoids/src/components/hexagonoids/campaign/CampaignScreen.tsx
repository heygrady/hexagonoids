import { type Component, createSignal, Show } from 'solid-js'

import { BackRow } from '../menu/BackRow'
import { useGameScreen } from '../menu/GameScreenProvider'
import { LastScore } from '../menu/LastScore'
import { MenuRow } from '../menu/MenuRow'
import { MenuScreen } from '../menu/MenuScreen'
import { VectorText } from '../menu/VectorText'
import { nextWorld } from './campaign'
import { describeNext } from './campaignNews'

/** Before the campaign, and after it. Play is the first row, and goes on where the player was. */
export const CampaignScreen: Component = () => {
  const { send, campaign, restartCampaign } = useGameScreen()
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
