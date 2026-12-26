/**
 * The plain crash check against the one on Babylon.js meshes that the game has today, in places picked at
 * random. Goes away with `collision/outlineCollisions.ts`.
 */

import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Scene } from '@babylonjs/core/scene'
import {
  BULLET_RADIUS,
  pointAround,
  type Quaternion,
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
  type SpatialPoint,
  unitPointToQuaternion,
} from '@heygrady/hexagonoids-engine'
import { createRNG } from '@neat-evolution/utils'
import { afterAll, describe, expect, it, vi } from 'vite-plus/test'

import {
  verifyBulletShipCollision,
  verifyShipRockCollision,
  verifyShipShipCollision,
} from '../../src/components/hexagonoids/collision/outlineCollisions'
import {
  RADIUS,
  ROCK_LARGE_SCALE,
  ROCK_MEDIUM_SCALE,
  ROCK_SMALL_SCALE,
} from '../../src/components/hexagonoids/constants'
import { createShipNodePool } from '../../src/components/hexagonoids/engine/shipNodePool'
import {
  isHit,
  isTouching,
  placeShip,
} from '../../src/components/hexagonoids/frame/crashCheck'
import { createRockNodes } from '../../src/components/hexagonoids/rock/createRockNodes'
import { ROCK_SHAPES } from '../../src/components/hexagonoids/rock/rockShapes'
import { poseShipNodes } from '../../src/components/hexagonoids/ship/poseShipNodes'
import {
  SHIP_SHAPES,
  type ShipLook,
} from '../../src/components/hexagonoids/ship/shipShapes'
import { toBabylon } from '../helpers/toBabylon'

const engine = new NullEngine()
const scene = new Scene(engine)
afterAll(() => {
  scene.dispose()
  engine.dispose()
})

const looks = Object.keys(SHIP_SHAPES) as ShipLook[]
const ships = new Map(
  looks.map((look) => {
    const pool = createShipNodePool(scene, null, look)
    return [look, [pool.acquire(), pool.acquire()] as const]
  })
)
const rocks = ROCK_SHAPES.map(({ outline }, i) => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(i / 4)
  const nodes = createRockNodes(scene, `rock ${i}`)
  random.mockRestore()
  return { nodes, outline }
})
const SIZES = [
  { radius: ROCK_LARGE_RADIUS, scale: ROCK_LARGE_SCALE },
  { radius: ROCK_MEDIUM_RADIUS, scale: ROCK_MEDIUM_SCALE },
  { radius: ROCK_SMALL_RADIUS, scale: ROCK_SMALL_SCALE },
]

const rng = createRNG('crashes')
const pick = <T>(list: readonly T[]): T => {
  const item = list[Math.floor(rng.gen() * list.length)]
  if (item === undefined) throw new Error('Nothing to pick from')
  return item
}
const pointOnGlobe = (): SpatialPoint => {
  const y = rng.gen() * 2 - 1
  const angle = rng.gen() * Math.PI * 2
  const flat = Math.sqrt(1 - y * y)
  return { x: flat * Math.cos(angle), y, z: flat * Math.sin(angle) }
}
/** Close enough that the circles touch, which is when the engine asks. */
const pointNear = (point: SpatialPoint, reach: number) =>
  pointAround(point, rng.gen() * Math.PI * 2, (rng.gen() * reach) / RADIUS)
const turnedAt = ({ x, y, z }: SpatialPoint) => ({
  orientation: unitPointToQuaternion(x, y, z),
  yaw: rng.gen() * Math.PI * 2,
})

/** Moves one of today's ships there. */
const poseShip = (
  look: ShipLook,
  which: 0 | 1,
  place: { orientation: Quaternion; yaw: number }
) => {
  const nodes = ships.get(look)?.[which]
  if (nodes === undefined) throw new Error(`No ${look}`)
  const { originNode, orientationNode, shipNode } = nodes
  const entry = { originNode, orientationNode, visualNode: shipNode }
  poseShipNodes(entry, place)
  shipNode.computeWorldMatrix(true)
  return entry
}

/** Asks both checks the same question in many places, and counts the answers. */
const compare = (times: number, ask: () => [today: boolean, here: boolean]) => {
  const answers = { crash: 0, miss: 0, different: 0 }
  for (let i = 0; i < times; i++) {
    const [today, here] = ask()
    answers[today ? 'crash' : 'miss']++
    if (today !== here) answers.different++
  }
  return answers
}

const nearRock = (look: ShipLook) => (): [boolean, boolean] => {
  const point = pointOnGlobe()
  const place = turnedAt(point)
  const { nodes, outline } = pick(rocks)
  const { radius, scale } = pick(SIZES)
  const { x, y, z } = pointNear(point, SHIP_RADIUS + radius)
  const orientation = unitPointToQuaternion(x, y, z)
  const rockNode: AbstractMesh = nodes.rockNode
  nodes.originNode.rotationQuaternion = toBabylon(orientation)
  rockNode.scaling.setAll(scale)
  rockNode.computeWorldMatrix(true)
  return [
    verifyShipRockCollision(poseShip(look, 0, place), {
      originNode: nodes.originNode,
      visualNode: rockNode,
    }),
    isTouching(placeShip(place, look), {
      outline,
      scale,
      orientation,
      yaw: Math.PI,
    }),
  ]
}

const nearShip = (look: ShipLook) => (): [boolean, boolean] => {
  const point = pointOnGlobe()
  const place = turnedAt(point)
  const other = turnedAt(pointNear(point, SHIP_RADIUS * 2))
  const otherLook = pick(looks)
  return [
    verifyShipShipCollision(
      poseShip(look, 0, place),
      poseShip(otherLook, 1, other)
    ),
    isTouching(placeShip(place, look), placeShip(other, otherLook)),
  ]
}

const nearBullet = (look: ShipLook) => (): [boolean, boolean] => {
  const point = pointOnGlobe()
  const place = turnedAt(point)
  const bullet = pointNear(point, SHIP_RADIUS + BULLET_RADIUS)
  return [
    verifyBulletShipCollision(bullet, poseShip(look, 0, place)),
    isHit(placeShip(place, look), bullet),
  ]
}

it('gives the same answer in 6000 places near a rock', () => {
  const { crash, miss, different } = compare(6000, nearRock('player'))
  expect(different).toBe(0)
  expect(crash).toBeGreaterThan(1000)
  expect(miss).toBeGreaterThan(1000)
})

describe.each(looks)('the %s', (look) => {
  it.each([
    ['rock', nearRock],
    ['ship', nearShip],
    ['bullet', nearBullet],
  ])('gives the same answer in 1000 places near a %s', (_what, near) => {
    const { crash, miss, different } = compare(1000, near(look))
    expect(different).toBe(0)
    expect(crash).toBeGreaterThan(100)
    expect(miss).toBeGreaterThan(100)
  })
})
