import type { Component } from 'solid-js'

import { GameOverRows } from './GameOverRows'
import { useGameScreen } from './GameScreenProvider'
import { MenuScreen } from './MenuScreen'
import { VectorText } from './VectorText'

export const GameOverScreen: Component = () => {
  const { screen } = useGameScreen()

  return (
    <MenuScreen title="Game over" large>
      <p class="game-menu-score">
        <VectorText text={`Score ${screen().score}`} />
      </p>
      <div class="game-menu-rows">
        <GameOverRows />
      </div>
    </MenuScreen>
  )
}
