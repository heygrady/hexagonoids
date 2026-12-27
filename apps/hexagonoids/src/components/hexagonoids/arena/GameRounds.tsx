import './gameRounds.css'

import { type Round, winnerOf } from '@heygrady/hexagonoids-engine'
import { type Component, For, Show, untrack } from 'solid-js'

import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { arenaProgress } from '../training/useArenaPilots'
import { describeBest } from './aloneNews'
import { gameNews } from './pilotNews'

const isOwn = ({ playerId }: { playerId: string }) =>
  playerId === DEFAULT_PLAYER_ID

/** The points of a round: the player's, and those of the best opponent if there is one. */
const YOU = {
  name: 'You',
  pointsIn: (round: Round) => round.find(isOwn)?.score,
}
const BEST_OPPONENT = {
  name: 'Best AI',
  pointsIn: (round: Round) =>
    winnerOf(round.filter((each) => !isOwn(each)))?.score,
}

/**
 * The rounds of a game in the arena, side by side, and what the pilots have learned in it. For a player who is alone, the best
 * game so far.
 */
export const GameRounds: Component = () => {
  const { rounds } = useEngine().state
  const { settings } = useSettings()
  const { screen, highScores } = useGameScreen()
  const isAlone = rounds[0]?.length === 1
  const lines = isAlone ? [YOU] : [YOU, BEST_OPPONENT]
  // It stays as it was at the end, also when they go on learning.
  const news = untrack(() =>
    isAlone
      ? describeBest(
          highScores.list('alone')[0]?.score,
          screen().lastGame?.row === 0
        )
      : gameNews(arenaProgress(settings().opponents))
  )

  return (
    <div class="game-rounds">
      <table>
        <thead>
          <tr>
            <td>
              <span class="sr-only">Points</span>
            </td>
            <For each={rounds}>
              {(_, i) => (
                <th scope="col">
                  <VectorText text={`Round ${i() + 1}`} />
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={lines}>
            {({ name, pointsIn }) => (
              <tr>
                <th scope="row">
                  <Show
                    when={!isAlone}
                    fallback={<span class="sr-only">You</span>}
                  >
                    <VectorText text={name} />
                  </Show>
                </th>
                <For each={rounds}>
                  {(round) => (
                    <td>
                      <VectorText text={String(pointsIn(round) ?? 0)} />
                    </td>
                  )}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <Show when={news}>
        <p>
          <VectorText text={news ?? ''} />
        </p>
      </Show>
    </div>
  )
}
