import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import type { JSX } from '@solidjs/web'
import type { Component } from 'solid-js'
import { For } from 'solid-js'

import { useScene } from '../solid-babylon/hooks/useScene'

import type { ShipNodes } from './engine/nodeTypes'
import { createShipNodePool } from './engine/shipNodePool'
import type { ObjectPool } from './pool/ObjectPool'
import { Ship } from './Ship'
import { lookOf } from './ship/lookOf'
import type { ShipLook } from './ship/shipShapes'

export interface ShipsProps {
  children?: JSX.Element
}

export const Ships: Component<ShipsProps> = (props) => {
  const engine = useGameState()
  const scene = useScene()
  const globe = scene.getMeshByName('globe')
  const pools = new Map<ShipLook, ObjectPool<ShipNodes>>()
  const poolFor = (shipId: string) => {
    const { players, ships } = engine.state
    const look = lookOf(players.get(ships.get(shipId)?.playerId ?? ''))
    const existing = pools.get(look)
    if (existing !== undefined) return existing
    const pool = createShipNodePool(scene, globe, look)
    pools.set(look, pool)
    return pool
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
