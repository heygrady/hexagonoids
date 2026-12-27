import { type Component, For, Show } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import type { HighScore } from './highScores'
import { MenuScreen } from './MenuScreen'
import { VectorText } from './VectorText'

interface ScoreTableProps {
  title: string
  scores: readonly HighScore[]
}

const ScoreTable: Component<ScoreTableProps> = (props) => (
  <section class="game-menu-table" aria-label={props.title}>
    <h3>
      <VectorText text={props.title} />
    </h3>
    <Show
      when={props.scores.length > 0}
      fallback={
        <p class="game-menu-note">
          <VectorText text="No scores yet" />
        </p>
      }
    >
      <table>
        <thead class="sr-only">
          <tr>
            <th scope="col">Place</th>
            <th scope="col">Initials</th>
            <th scope="col">Score</th>
            <th scope="col">Date</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.scores}>
            {({ initials, score, date }, index) => (
              <tr>
                <td>
                  <VectorText text={String(index() + 1)} />
                </td>
                <td>
                  <VectorText text={initials} />
                </td>
                <td>
                  <VectorText text={String(score)} />
                </td>
                <td>
                  <VectorText text={date} />
                </td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </Show>
  </section>
)

/** The best scores alone and with opponents, next to each other. Those of whole campaigns are there after the first one. */
export const HighScoresScreen: Component = () => {
  const { highScores } = useGameScreen()
  const [alone, arena] = [highScores.list('alone'), highScores.list('arena')]
  const campaign = highScores.list('campaign')

  return (
    <MenuScreen title="High scores">
      <div class="game-menu-tables">
        <ScoreTable title="Alone" scores={alone} />
        <ScoreTable title="With opponents" scores={arena} />
        <Show when={campaign.length > 0}>
          <ScoreTable title="Campaign" scores={campaign} />
        </Show>
      </div>
      <div class="game-menu-rows">
        <BackRow />
      </div>
    </MenuScreen>
  )
}
