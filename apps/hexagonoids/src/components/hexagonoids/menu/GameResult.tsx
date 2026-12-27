import { type Component, Show } from 'solid-js'

import { GameRounds } from '../arena/GameRounds'
import { describeEnd } from '../campaign/campaignNews'
import { CampaignWorlds } from '../campaign/CampaignWorlds'
import { useEngine } from '../engine/EngineProvider'
import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { describePlace } from './highScores'
import { InitialsRows, type InitialsRowsProps } from './InitialsRows'
import { MenuRow } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { VectorText } from './VectorText'

/**
 * The end of a game: its score, the rounds or the worlds that it came from, and what to do next. The initials are there only for a score that
 * made the list.
 */
export const GameResult: Component<InitialsRowsProps> = (props) => {
  const { state } = useEngine()
  const { screen, send, campaign } = useGameScreen()
  const score = () => screen().lastGame?.score ?? 0
  const row = () => screen().lastGame?.row ?? null

  return (
    <MenuScreen title="Result" isTitleHidden>
      <div class="game-result">
        <p class="game-result-score">
          <VectorText text={String(score())} />
        </p>
        <Show when={row() !== null}>
          <p>
            <VectorText text={describePlace(row() ?? 0)} />
          </p>
        </Show>
        <Show when={screen().game === 'campaign'}>
          <p class="campaign-end">
            <VectorText text={describeEnd(campaign())} />
          </p>
        </Show>
      </div>
      <Show
        when={screen().game === 'campaign'}
        fallback={
          <Show when={state.rounds.length > 0}>
            <GameRounds />
          </Show>
        }
      >
        <CampaignWorlds />
      </Show>
      <Show
        when={screen().sub === 'initials'}
        fallback={
          <div class="game-menu-rows">
            <MenuRow
              label="Play again"
              onChoose={() => send({ type: 'start', game: screen().game })}
            />
            <BackRow />
          </div>
        }
      >
        <InitialsRows onKeys={props.onKeys} />
      </Show>
    </MenuScreen>
  )
}
