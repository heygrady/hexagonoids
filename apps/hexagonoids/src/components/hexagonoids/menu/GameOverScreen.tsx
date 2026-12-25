import type { Component } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { MenuRow } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { VectorText } from './VectorText'

export const GameOverScreen: Component = () => {
  const { screen, send } = useGameScreen()

  return (
    <MenuScreen title="Game over" large>
      <p class="game-menu-score">
        <VectorText text={`Score ${screen().score}`} />
      </p>
      <div class="game-menu-rows">
        <MenuRow label="Play again" onChoose={() => send({ type: 'start' })} />
        <MenuRow label="Main menu" onChoose={() => send({ type: 'quit' })} />
      </div>
    </MenuScreen>
  )
}
