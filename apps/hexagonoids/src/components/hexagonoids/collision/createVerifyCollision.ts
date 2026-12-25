import type { EngineHooks, GameState } from '@heygrady/hexagonoids-engine'

import type { NodeRegistry } from '../NodeRegistry'
import { poseShipNodes } from '../ship/poseShipNodes'

import { verifyShipRockCollision } from './verifyShipRockCollision'

/**
 * The engine's `verifyCollision` hook: a ship crashes when its drawn outline touches a rock's.
 *
 * The engine asks in the middle of a tick, before the frame is drawn, so the nodes still stand where they
 * were. This moves the two it needs first, at most once for each in a tick.
 */
export function createVerifyCollision(
  getState: () => GameState,
  registry: NodeRegistry
): NonNullable<EngineHooks['verifyCollision']> {
  let posedAt = Number.NaN
  const posed = new Set<string>()

  return (a, b, type) => {
    if (type !== 'ship-rock') return true

    const shipKey = `ship:${a.id}`
    const rockKey = `rock:${b.id}`
    const shipEntry = registry.get(shipKey)
    const rockEntry = registry.get(rockKey)
    if (shipEntry == null || rockEntry == null) return true

    const state = getState()
    const ship = state.ships.get(a.id)
    const rock = state.rocks.get(b.id)
    if (ship == null || rock == null) return true

    if (state.now !== posedAt) {
      posedAt = state.now
      posed.clear()
    }
    if (!posed.has(shipKey)) {
      posed.add(shipKey)
      poseShipNodes(shipEntry, ship)
      shipEntry.visualNode.computeWorldMatrix(true)
    }
    if (!posed.has(rockKey)) {
      posed.add(rockKey)
      const o = rock.orientation
      rockEntry.originNode.rotationQuaternion?.copyFromFloats(
        o.x,
        o.y,
        o.z,
        o.w
      )
      rockEntry.visualNode.computeWorldMatrix(true)
    }

    return verifyShipRockCollision(shipEntry, rockEntry)
  }
}
