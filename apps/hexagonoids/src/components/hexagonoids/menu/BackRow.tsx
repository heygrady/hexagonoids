import type { Component } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { MenuRow } from './MenuRow'

export const BackRow: Component = () => {
  const { screen, send } = useGameScreen()

  // After a game there is nothing to go back to, only the next screen.
  return (
    <MenuRow
      label={screen().phase === 'game-over' ? 'Continue' : 'Back'}
      onChoose={() => send({ type: 'back' })}
    />
  )
}
