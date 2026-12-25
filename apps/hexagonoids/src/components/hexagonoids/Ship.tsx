import type { Component } from 'solid-js'
import { onCleanup, onSettled } from 'solid-js'

import type { ShipNodes } from './engine/nodeTypes'
import { useNodeRegistry } from './NodeRegistry'
import type { ObjectPool } from './pool/ObjectPool'

export interface ShipProps {
  shipId: string
  pool: ObjectPool<ShipNodes>
}

export const Ship: Component<ShipProps> = (props) => {
  const registry = useNodeRegistry()

  let nodes: ShipNodes | undefined
  // Kept from the start: once the ship is gone, `props.pool` can no longer tell whose it was.
  let pool: ObjectPool<ShipNodes> | undefined

  onSettled(() => {
    pool = props.pool
    nodes = pool.acquire()

    registry.register(`ship:${props.shipId}`, {
      originNode: nodes.originNode,
      visualNode: nodes.shipNode,
      positionNode: nodes.positionNode,
      orientationNode: nodes.orientationNode,
      shipTailNode: nodes.shipTailNode,
      needsInit: true,
    })
  })

  onCleanup(() => {
    registry.unregister(`ship:${props.shipId}`)
    if (nodes !== undefined) pool?.release(nodes)
  })

  return null
}
