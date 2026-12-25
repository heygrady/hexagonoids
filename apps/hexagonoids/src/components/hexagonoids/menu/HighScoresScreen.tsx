import { type Component, For, Show } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { MenuScreen } from './MenuScreen'
import { ShipMarker } from './ShipMarker'
import { VectorText } from './VectorText'

export const HighScoresScreen: Component = () => {
  const { screen, highScores } = useGameScreen()
  const scores = highScores.list()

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
          classList={{ 'game-menu-scores-new': screen().newRow !== null }}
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
        <BackRow />
      </div>
    </MenuScreen>
  )
}
