import type { Component } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { MenuRow } from './MenuRow'

export const BackRow: Component = () => {
  const { send } = useGameScreen()

  return (
    <MenuRow
      label="Back"
      sound="back"
      onChoose={() => send({ type: 'back' })}
    />
  )
}
