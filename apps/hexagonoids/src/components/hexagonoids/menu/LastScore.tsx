import { type Component, Show } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { describeGame } from './highScores'
import { VectorText } from './VectorText'

/** The score of the game that has just ended. */
export const LastScore: Component = () => {
  const { screen } = useGameScreen()
  const text = () => {
    const { lastGame } = screen()
    return lastGame === null ? '' : describeGame(lastGame)
  }

  return (
    <Show when={text()}>
      <p class="game-menu-score">
        <VectorText text={text()} />
      </p>
    </Show>
  )
}
