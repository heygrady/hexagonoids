import type {
  EngineHooks,
  EntityRef,
  GameState,
} from '@heygrady/hexagonoids-engine'

import type { CullableEntry, NodeRegistry } from '../NodeRegistry'
import { poseShipNodes } from '../ship/poseShipNodes'

import {
  verifyBulletShipCollision,
  verifyShipRockCollision,
  verifyShipShipCollision,
} from './outlineCollisions'

/**
 * The engine's `verifyCollision` hook: a ship crashes when its drawn outline touches the outline of a rock,
 * another ship or a bullet.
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

  /** The nodes of a ship or a rock, standing where the engine has it. */
  const pose = ({ id, type }: EntityRef): CullableEntry | undefined => {
    const key = `${type}:${id}`
    const entry = registry.get(key)
    const state = getState()
    if (entry == null) return undefined
    if (state.now !== posedAt) {
      posedAt = state.now
      posed.clear()
    }
    if (posed.has(key)) return entry

    if (type === 'ship') {
      const ship = state.ships.get(id)
      if (ship == null) return undefined
      poseShipNodes(entry, ship)
    } else {
      const rock = state.rocks.get(id)
      if (rock == null) return undefined
      const o = rock.orientation
      entry.originNode.rotationQuaternion?.copyFromFloats(o.x, o.y, o.z, o.w)
    }
    posed.add(key)
    entry.visualNode.computeWorldMatrix(true)
    return entry
  }

  return (a, b, type) => {
    if (type === 'bullet-rock') return true
    const target = pose(b)
    if (target === undefined) return true

    if (type === 'bullet-ship') {
      const bullet = getState().bullets.get(a.id)
      return bullet == null || verifyBulletShipCollision(bullet, target)
    }
    const ship = pose(a)
    if (ship === undefined) return true
    return type === 'ship-ship'
      ? verifyShipShipCollision(ship, target)
      : verifyShipRockCollision(ship, target)
  }
}
