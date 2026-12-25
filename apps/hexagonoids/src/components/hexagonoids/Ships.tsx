import { isOpponent } from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import type { JSX } from '@solidjs/web'
import type { Component } from 'solid-js'
import { For } from 'solid-js'

import { useScene } from '../solid-babylon/hooks/useScene'

import { createShipNodePool } from './engine/shipNodePool'
import { Ship } from './Ship'

export interface ShipsProps {
  children?: JSX.Element
}

export const Ships: Component<ShipsProps> = (props) => {
  const engine = useGameState()
  const scene = useScene()
  const globe = scene.getMeshByName('globe')
  const pools = {
    player: createShipNodePool(scene, globe, 'player'),
    opponent: createShipNodePool(scene, globe, 'opponent'),
  }
  const poolFor = (shipId: string) => {
    const { players, ships } = engine.state
    const player = players.get(ships.get(shipId)?.playerId ?? '')
    const isOther = player !== undefined && isOpponent(player)
    return isOther ? pools.opponent : pools.player
  }

  return (
    <>
      <For each={engine.shipIds()}>
        {(id) => <Ship shipId={id} pool={poolFor(id)} />}
      </For>
      {props.children}
    </>
  )
}
