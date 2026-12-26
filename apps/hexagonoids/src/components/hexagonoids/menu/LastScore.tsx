import { type Component, Show } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { describeGame } from './highScores'
import type { ScoredGame } from './screenState'
import { VectorText } from './VectorText'

/** The score of the game that has just ended, if it was this one. */
export const LastScore: Component<{ game: ScoredGame }> = (props) => {
  const { screen } = useGameScreen()
  const text = () => {
    const { game, lastGame } = screen()
    return game !== props.game || lastGame === null
      ? ''
      : describeGame(lastGame)
  }

  return (
    <Show when={text()}>
      <p class="game-menu-score">
        <VectorText text={text()} />
      </p>
    </Show>
  )
}
