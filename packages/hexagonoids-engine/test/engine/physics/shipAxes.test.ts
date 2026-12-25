import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { describe, expect, it } from 'vite-plus/test'
import {
  MAX_DURATION,
  TURN_RATE,
} from '../../../src/features/engine/constants.js'
import { createGame } from '../../../src/features/engine/createGame.js'
import { getShipAxes } from '../../../src/features/engine/physics/shipAxes.js'
import { turnShip } from '../../../src/features/engine/physics/turnShip.js'
import { startPlayer } from '../../../src/features/engine/player/playerActions.js'

const PILOT = 'pilot'
const IDLE = { left: false, right: false, thrust: false, fire: false }

/** A ship that has flown and turned for a while, so its frame no longer fits the map. */
function flownShip(seed: string) {
  const engine = createGame({ seed })
  startPlayer(engine.state, PILOT, engine.rng)
  const player = engine.state.players.get(PILOT)
  const ship = engine.state.ships.values().next().value
  if (player == null || ship == null) throw new Error('Expected a ship')
  player.nextWaveCheckAt = Number.POSITIVE_INFINITY
  for (let i = 0; i < 300; i++) {
    engine.tick({ [PILOT]: { ...IDLE, thrust: true, left: i % 60 < 20 } }, 33)
  }
  ship.angularVelocity = Vector3.Zero()
  return { engine, ship }
}

/** How far along each axis something went. */
function along(
  axes: ReturnType<typeof getShipAxes>,
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number }
) {
  const x = to.x - from.x
  const y = to.y - from.y
  const z = to.z - from.z
  const length = Math.hypot(x, y, z)
  return {
    forward:
      (x * axes.forwardX + y * axes.forwardY + z * axes.forwardZ) / length,
    right: (x * axes.rightX + y * axes.rightY + z * axes.rightZ) / length,
  }
}

describe.each(['a', 'b', 'c'])('getShipAxes (seed %s)', (seed) => {
  it('forward is where thrust moves the ship', () => {
    const { engine, ship } = flownShip(seed)
    const axes = getShipAxes(ship)
    const from = { x: ship.x, y: ship.y, z: ship.z }
    engine.tick({ [PILOT]: { ...IDLE, thrust: true } }, 33)
    const moved = along(axes, from, ship)
    expect(moved.forward).toBeCloseTo(1, 3)
    expect(moved.right).toBeCloseTo(0, 3)
  })

  it('right is where thrust moves the ship after a quarter turn right', () => {
    const { engine, ship } = flownShip(seed)
    const axes = getShipAxes(ship)
    turnShip(ship, 1, (Math.PI / 2 / TURN_RATE) * 1000, Infinity)
    const from = { x: ship.x, y: ship.y, z: ship.z }
    engine.tick({ [PILOT]: { ...IDLE, thrust: true } }, 33)
    const moved = along(axes, from, ship)
    expect(moved.right).toBeCloseTo(1, 3)
    expect(moved.forward).toBeCloseTo(0, 3)
  })

  it('forward is where a bullet from a still ship flies', () => {
    const { engine, ship } = flownShip(seed)
    engine.tick({}, MAX_DURATION)
    const axes = getShipAxes(ship)
    engine.tick({ [PILOT]: { ...IDLE, fire: true } }, 33)
    const bullet = engine.state.bullets.values().next().value
    if (bullet == null) throw new Error('Expected a bullet')
    const from = { x: bullet.x, y: bullet.y, z: bullet.z }
    engine.tick({}, 33)
    const moved = along(axes, from, bullet)
    // The globe curves away under the bullet, so it is a little less than 1.
    expect(moved.forward).toBeGreaterThan(0.99)
    expect(moved.right).toBeCloseTo(0, 3)
  })
})
