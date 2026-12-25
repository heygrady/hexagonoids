import { type Component, For, Show } from 'solid-js'

import { BackRow } from './BackRow'
import { GameOverRows } from './GameOverRows'
import { useGameScreen } from './GameScreenProvider'
import { MenuScreen } from './MenuScreen'
import { ShipMarker } from './ShipMarker'
import { VectorText } from './VectorText'

/** The list. After a game that made it, this is also the game-over screen. */
export const HighScoresScreen: Component = () => {
  const { screen, highScores } = useGameScreen()
  const scores = highScores.list()
  const afterGame = () => screen().newRow !== null

  return (
    <MenuScreen title="High scores">
      <Show
        when={scores.length > 0}
        fallback={
          <p class="game-menu-note">
            <VectorText text="No scores yet" />
          </p>
        }
      >
        <table
          class="game-menu-scores"
          classList={{ 'game-menu-scores-new': afterGame() }}
        >
          <thead class="sr-only">
            <tr>
              <th scope="col">Place</th>
              <th scope="col">Initials</th>
              <th scope="col">Score</th>
              <th scope="col">Date</th>
            </tr>
          </thead>
          <tbody>
            <For each={scores}>
              {({ initials, score, date }, index) => (
                <tr
                  aria-current={
                    index() === screen().newRow ? 'true' : undefined
                  }
                >
                  <td>
                    <ShipMarker />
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
      <div class="game-menu-rows">
        <Show when={afterGame()} fallback={<BackRow />}>
          <GameOverRows />
        </Show>
      </div>
    </MenuScreen>
  )
}
