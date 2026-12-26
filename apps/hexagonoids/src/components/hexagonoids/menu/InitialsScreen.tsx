import type { Component } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { InitialsRows, type InitialsRowsProps } from './InitialsRows'
import { LastScore } from './LastScore'
import { MenuScreen } from './MenuScreen'

/** After a game with a score that made the list. */
export const InitialsScreen: Component<InitialsRowsProps> = (props) => {
  const { screen } = useGameScreen()

  return (
    <MenuScreen title="New high score">
      <LastScore game={screen().game} />
      <InitialsRows onKeys={props.onKeys} />
    </MenuScreen>
  )
}
