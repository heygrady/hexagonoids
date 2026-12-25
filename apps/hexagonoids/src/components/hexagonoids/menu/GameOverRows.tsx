import type { Component } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { MenuRow } from './MenuRow'

/** What the player can do after a game. */
export const GameOverRows: Component = () => {
  const { send } = useGameScreen()

  return (
    <>
      <MenuRow label="Play again" onChoose={() => send({ type: 'start' })} />
      <MenuRow label="Main menu" onChoose={() => send({ type: 'quit' })} />
    </>
  )
}
