import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import {
  createGame,
  ROCK_SMALL_SIZE,
  spawnRock,
  spawnShip,
} from '@heygrady/hexagonoids-engine'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { createVerifyCollision } from '../../src/components/hexagonoids/collision/createVerifyCollision'
import {
  RADIUS,
  ROCK_SMALL_SCALE,
} from '../../src/components/hexagonoids/constants'
import { createShipNodePool } from '../../src/components/hexagonoids/engine/shipNodePool'
import { NodeRegistry } from '../../src/components/hexagonoids/NodeRegistry'
import { createRockNodes } from '../../src/components/hexagonoids/rock/createRockNodes'

describe('createVerifyCollision', () => {
  let engine: NullEngine
  let scene: Scene

  beforeAll(() => {
    engine = new NullEngine()
    scene = new Scene(engine)
  })

  afterAll(() => {
    scene.dispose()
    engine.dispose()
  })

  /**
   * A ship, and a small rock where its nose is when it does not turn. The rock is so close that the nose
   * reaches past the deepest dent of every rock shape, and so small that no other part of the ship can
   * touch it.
   */
  const setUp = (rockShape: number) => {
    const { state, rng } = createGame({ seed: 'outline' })
    const ship = spawnShip(state, 'p1', { x: 1, y: 0, z: 0 }, rng)
    const ahead = Vector3.Forward().applyRotationQuaternion(ship.orientation)
    const nose = new Vector3(ship.x, ship.y, ship.z)
      .add(ahead.scale(0.125 / RADIUS))
      .normalize()
    const rock = spawnRock(state, nose, ROCK_SMALL_SIZE, rng)

    const shipNodes = createShipNodePool(scene).acquire()
    const random = vi.spyOn(Math, 'random').mockReturnValue(rockShape / 4)
    const rockNodes = createRockNodes(scene, rock.id)
    random.mockRestore()
    rockNodes.rockNode.scaling.setAll(ROCK_SMALL_SCALE)
    const registry = new NodeRegistry()
    registry.register(`ship:${ship.id}`, {
      originNode: shipNodes.originNode,
      orientationNode: shipNodes.orientationNode,
      visualNode: shipNodes.shipNode,
    })
    registry.register(`rock:${rock.id}`, {
      originNode: rockNodes.originNode,
      visualNode: rockNodes.rockNode,
    })
    const verify = createVerifyCollision(() => state, registry)
    const crashes = () =>
      verify(
        { id: ship.id, type: 'ship' },
        { id: rock.id, type: 'rock' },
        'ship-rock'
      )
    return { state, ship, crashes }
  }

  it.each([0, 1, 2, 3])(
    'uses the heading the ship has now, with rock shape %i',
    (shape) => {
      const { state, ship, crashes } = setUp(shape)
      const answers = [0, 90, 180, 270].map((degrees) => {
        ship.yaw = (degrees * Math.PI) / 180
        state.now += 1
        return crashes()
      })
      expect(answers).toEqual([true, false, false, false])
    }
  )
})
