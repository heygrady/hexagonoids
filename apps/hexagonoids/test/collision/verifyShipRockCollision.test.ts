import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import {
  ROCK_LARGE_RADIUS,
  SHIP_RADIUS,
  unitPointToQuaternion,
} from '@heygrady/hexagonoids-engine'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { verifyShipRockCollision } from '../../src/components/hexagonoids/collision/verifyShipRockCollision'
import {
  RADIUS,
  ROCK_LARGE_SCALE,
  SHIP_SCALE,
} from '../../src/components/hexagonoids/constants'
import type { ShipNodes } from '../../src/components/hexagonoids/engine/nodeTypes'
import { createShipNodePool } from '../../src/components/hexagonoids/engine/shipNodePool'
import {
  createRockNodes,
  type RockNodes,
} from '../../src/components/hexagonoids/rock/createRockNodes'

// The first rock shape has a notch, and the test turns the notch towards the ship. So the nose can be deep
// inside the rock's circle and still touch nothing.
const NOTCH_DEPTH = 2 * ROCK_LARGE_SCALE
const NOSE = 56 * SHIP_SCALE
const GAP = 0.02

const places: Array<[name: string, x: number, y: number, z: number]> = [
  ['on the equator', 1, 0, 0],
  ['halfway to the north pole', 0, Math.SQRT1_2, Math.SQRT1_2],
  ['on the 180-degree line', -1, 0, 0],
  ['on the 180-degree line, far south', -0.6, -0.8, 0],
  ['at the north pole', 0, 1, 0],
  ['one degree from the south pole', Math.sin(Math.PI / 180), -1, 0],
]

const headings = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6)

describe('verifyShipRockCollision', () => {
  let engine: NullEngine
  let scene: Scene
  let ship: ShipNodes
  let rock: RockNodes

  beforeAll(() => {
    engine = new NullEngine()
    scene = new Scene(engine)
    ship = createShipNodePool(scene).acquire()
    const random = vi.spyOn(Math, 'random').mockReturnValue(0)
    rock = createRockNodes(scene, 'notched')
    random.mockRestore()
  })

  afterAll(() => {
    scene.dispose()
    engine.dispose()
  })

  /** Puts the ship at a place, and the rock straight ahead of its nose. */
  const crashes = (
    [x, y, z]: [number, number, number],
    heading: number,
    noseToNotch: number
  ) => {
    const place = unitPointToQuaternion(
      ...new Vector3(x, y, z).normalize().asArray()
    )
    const facing = place.multiply(
      Quaternion.RotationAxis(Vector3.Up(), heading)
    )
    const distance = NOSE + noseToNotch + NOTCH_DEPTH
    expect(distance).toBeLessThan(SHIP_RADIUS + ROCK_LARGE_RADIUS)
    const ahead = Quaternion.RotationAxis(Vector3.Right(), distance / RADIUS)
    ship.originNode.rotationQuaternion = facing
    rock.originNode.rotationQuaternion = facing.multiply(ahead)
    ship.shipNode.computeWorldMatrix(true)
    rock.rockNode.computeWorldMatrix(true)
    return verifyShipRockCollision(
      { originNode: ship.originNode, visualNode: ship.shipNode },
      { originNode: rock.originNode, visualNode: rock.rockNode }
    )
  }

  it.each(places)(
    'lets the nose into the notch without a crash %s',
    (_name, ...place) => {
      const answers = headings.map((heading) => crashes(place, heading, GAP))
      expect(answers).toEqual(headings.map(() => false))
    }
  )

  it.each(places)(
    'crashes when the nose goes through the notch %s',
    (_name, ...place) => {
      const answers = headings.map((heading) => crashes(place, heading, -GAP))
      expect(answers).toEqual(headings.map(() => true))
    }
  )

  it.each(places)(
    'crashes with the ship inside the rock %s',
    (_name, ...place) => {
      const middle = -(NOSE + NOTCH_DEPTH)
      const answers = headings.map((heading) => crashes(place, heading, middle))
      expect(answers).toEqual(headings.map(() => true))
    }
  )
})
