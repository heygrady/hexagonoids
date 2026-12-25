import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import {
  BULLET_RADIUS,
  ROCK_LARGE_RADIUS,
  SHIP_RADIUS,
  unitPointToQuaternion,
} from '@heygrady/hexagonoids-engine'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import {
  verifyBulletShipCollision,
  verifyShipRockCollision,
  verifyShipShipCollision,
} from '../../src/components/hexagonoids/collision/outlineCollisions'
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
import { toBabylon } from '../helpers/toBabylon'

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
    const facing = toBabylon(place).multiply(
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

describe('ships in the arena', () => {
  let engine: NullEngine
  let scene: Scene
  let ship: ShipNodes
  let other: ShipNodes
  let fork: ShipNodes

  beforeAll(() => {
    engine = new NullEngine()
    scene = new Scene(engine)
    const pool = createShipNodePool(scene)
    ship = pool.acquire()
    other = pool.acquire()
    fork = createShipNodePool(scene, null, 'fork').acquire()
  })

  afterAll(() => {
    scene.dispose()
    engine.dispose()
  })

  const nodes = ({ originNode, shipNode }: ShipNodes) => ({
    originNode,
    visualNode: shipNode,
  })

  /** Which way is ahead and to the right of a ship that stands in place `facing`, that far away. */
  const move = (facing: Quaternion, ahead: number, right: number) =>
    facing
      .multiply(Quaternion.RotationAxis(Vector3.Right(), ahead / RADIUS))
      .multiply(Quaternion.RotationAxis(Vector3.Forward(), -right / RADIUS))

  const stand = (nodes: ShipNodes, place: Quaternion) => {
    nodes.originNode.rotationQuaternion = place
    nodes.shipNode.computeWorldMatrix(true)
  }

  const facings = places.flatMap(([, x, y, z]) =>
    headings.map((heading) =>
      toBabylon(
        unitPointToQuaternion(...new Vector3(x, y, z).normalize().asArray())
      ).multiply(Quaternion.RotationAxis(Vector3.Up(), heading))
    )
  )

  // The ship reaches 32 units to each side of its tail, and only 16 beside its middle.
  const TAIL = 40 * SHIP_SCALE
  const WING = 32 * SHIP_SCALE

  const touchesShip = (ahead: number, right: number) => {
    const answers = facings.map((facing) => {
      stand(ship, facing)
      stand(other, move(facing, ahead, right))
      return verifyShipShipCollision(nodes(ship), nodes(other))
    })
    return new Set(answers)
  }

  it('crash when the nose of one reaches the tail of the other', () => {
    // There is a dent of 16 units in the tail.
    const dent = 16 * SHIP_SCALE
    expect(touchesShip(NOSE + TAIL - dent - GAP, 0)).toEqual(new Set([true]))
    expect(touchesShip(NOSE + TAIL - dent + GAP, 0)).toEqual(new Set([false]))
  })

  it('pass side by side, although their circles overlap', () => {
    const beside = WING * 2
    expect(beside + GAP).toBeLessThan(SHIP_RADIUS * 2)
    expect(touchesShip(0, beside - GAP)).toEqual(new Set([true]))
    expect(touchesShip(0, beside + GAP)).toEqual(new Set([false]))
  })

  const isShotAt = (ahead: number, right: number, target = ship) => {
    const answers = facings.map((facing) => {
      stand(target, facing)
      const at = Vector3.Up().applyRotationQuaternion(
        move(facing, ahead, right)
      )
      return verifyBulletShipCollision(at, nodes(target))
    })
    return new Set(answers)
  }

  it('are hit by a bullet that touches the line, and by one inside it', () => {
    const hit = BULLET_RADIUS * 0.8
    expect(isShotAt(NOSE + hit, 0)).toEqual(new Set([true]))
    expect(isShotAt(0, 0)).toEqual(new Set([true]))
  })

  it('are missed by a bullet beside the nose, although it is in the circle', () => {
    const [ahead, beside] = [NOSE * 0.7, WING]
    expect(Math.hypot(ahead, beside)).toBeLessThan(SHIP_RADIUS + BULLET_RADIUS)
    expect(isShotAt(ahead, beside)).toEqual(new Set([false]))
  })

  it('are hit where they are drawn, whichever ship it is', () => {
    // The fork is widest in the middle, and the player's ship at its tail.
    const forkSide = [-1 * SHIP_SCALE, 35 * SHIP_SCALE] as const
    expect(isShotAt(...forkSide, fork)).toEqual(new Set([true]))
    expect(isShotAt(...forkSide, ship)).toEqual(new Set([false]))
    const tailCorner = [-38 * SHIP_SCALE, 30 * SHIP_SCALE] as const
    expect(isShotAt(...tailCorner, fork)).toEqual(new Set([false]))
    expect(isShotAt(...tailCorner, ship)).toEqual(new Set([true]))
  })
})
