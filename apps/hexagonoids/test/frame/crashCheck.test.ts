import {
  BULLET_RADIUS,
  Quaternion,
  ROCK_LARGE_RADIUS,
  SHIP_RADIUS,
  unitPointToQuaternion,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  ROCK_LARGE_SCALE,
  SHIP_SCALE,
} from '../../src/components/hexagonoids/constants'
import {
  isHit,
  isTouching,
  type Placed,
  placeShip,
} from '../../src/components/hexagonoids/frame/crashCheck'
import { ROCK_SHAPES } from '../../src/components/hexagonoids/rock/rockShapes'
import type { ShipLook } from '../../src/components/hexagonoids/ship/shipShapes'

const GAP = 0.02
const NOSE = 56 * SHIP_SCALE
/** The player's ship reaches 32 units to each side of its tail, and only 16 beside its middle. */
const TAIL = 40 * SHIP_SCALE
const WING = 32 * SHIP_SCALE

const EARTH = 5
const places: Array<
  [name: string, x: number, y: number, z: number, radius?: number]
> = [
  ['on the equator', 1, 0, 0],
  ['halfway to the north pole', 0, Math.SQRT1_2, Math.SQRT1_2],
  ['on the 180-degree line', -1, 0, 0],
  ['on the 180-degree line, far south', -0.6, -0.8, 0],
  ['at the north pole', 0, 1, 0],
  ['one degree from the south pole', Math.sin(Math.PI / 180), -1, 0],
  ['on a small world', -1, 0, 0, 2.2],
  ['on a giant', -1, 0, 0, 9.1],
]

/** Twelve ways to look at a place. Whether two things touch must not depend on it. */
const facingsAt = ([x, y, z]: number[]) => {
  const { x: a, y: b, z: c } = new Vector3(x, y, z).normalize()
  return Array.from({ length: 12 }, (_, i) =>
    unitPointToQuaternion(a, b, c).multiply(
      Quaternion.RotationAxis(Vector3.Up(), (i * Math.PI) / 6)
    )
  )
}

/** The same place, that much further ahead and to the right. */
const moveOn =
  (radius: number) => (facing: Quaternion, ahead: number, right: number) =>
    facing
      .multiply(Quaternion.RotationAxis(Vector3.Right(), ahead / radius))
      .multiply(Quaternion.RotationAxis(new Vector3(0, 0, 1), -right / radius))

const shipAt = (orientation: Quaternion, look: ShipLook = 'player') =>
  placeShip({ orientation, yaw: 0 }, look)

/** The first rock has a notch, which this turns towards the ship. */
const rockAt = (orientation: Quaternion): Placed => ({
  outline: ROCK_SHAPES[0]?.outline ?? [],
  scale: ROCK_LARGE_SCALE,
  orientation,
  yaw: Math.PI,
})
const NOTCH_DEPTH = 2 * ROCK_LARGE_SCALE

describe.each(places)('a ship %s', (_name, ...where) => {
  const [x, y, z, radius = EARTH] = where
  const move = moveOn(radius)
  const facings = facingsAt([x, y, z])
  const answers = (check: (facing: Quaternion) => boolean) =>
    new Set(facings.map(check))

  const touchesRock = (noseToNotch: number) => {
    const ahead = NOSE + noseToNotch + NOTCH_DEPTH
    expect(ahead).toBeLessThan(SHIP_RADIUS + ROCK_LARGE_RADIUS)
    return answers((facing) =>
      isTouching(shipAt(facing), rockAt(move(facing, ahead, 0)), radius)
    )
  }
  const touchesShip = (ahead: number, right: number) =>
    answers((facing) =>
      isTouching(shipAt(facing), shipAt(move(facing, ahead, right)), radius)
    )
  const isShotAt = (ahead: number, right: number, look?: ShipLook) =>
    answers((facing) =>
      isHit(
        shipAt(facing, look),
        Vector3.Up().applyRotationQuaternion(move(facing, ahead, right)),
        radius
      )
    )

  it('can put its nose into the notch of a rock', () => {
    expect(touchesRock(GAP)).toEqual(new Set([false]))
    expect(touchesRock(-GAP)).toEqual(new Set([true]))
  })

  it('crashes inside a rock, where no lines cross', () => {
    expect(touchesRock(-(NOSE + NOTCH_DEPTH))).toEqual(new Set([true]))
  })

  it('crashes when its nose reaches the tail of another', () => {
    // There is a dent of 16 units in the tail.
    const dent = 16 * SHIP_SCALE
    expect(touchesShip(NOSE + TAIL - dent - GAP, 0)).toEqual(new Set([true]))
    expect(touchesShip(NOSE + TAIL - dent + GAP, 0)).toEqual(new Set([false]))
  })

  it('passes another side by side, although their circles overlap', () => {
    expect(WING * 2 + GAP).toBeLessThan(SHIP_RADIUS * 2)
    expect(touchesShip(0, WING * 2 - GAP)).toEqual(new Set([true]))
    expect(touchesShip(0, WING * 2 + GAP)).toEqual(new Set([false]))
  })

  it('is hit by a bullet that touches the line, and by one inside it', () => {
    expect(isShotAt(NOSE + BULLET_RADIUS * 0.8, 0)).toEqual(new Set([true]))
    expect(isShotAt(0, 0)).toEqual(new Set([true]))
  })

  it('is missed by a bullet beside its nose, although it is in the circle', () => {
    const [ahead, beside] = [NOSE * 0.7, WING]
    expect(Math.hypot(ahead, beside)).toBeLessThan(SHIP_RADIUS + BULLET_RADIUS)
    expect(isShotAt(ahead, beside)).toEqual(new Set([false]))
  })

  it('is hit where it is drawn, whichever ship it is', () => {
    // The fork is widest in the middle, and the player's ship at its tail.
    const forkSide = [-1 * SHIP_SCALE, 35 * SHIP_SCALE] as const
    expect(isShotAt(...forkSide, 'fork')).toEqual(new Set([true]))
    expect(isShotAt(...forkSide, 'player')).toEqual(new Set([false]))
    const tailCorner = [-38 * SHIP_SCALE, 30 * SHIP_SCALE] as const
    expect(isShotAt(...tailCorner, 'fork')).toEqual(new Set([false]))
    expect(isShotAt(...tailCorner, 'player')).toEqual(new Set([true]))
  })
})
