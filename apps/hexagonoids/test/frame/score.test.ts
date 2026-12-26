import { Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { CAMERA_RADIUS } from '../../src/components/hexagonoids/constants'
import { hudAt } from '../../src/components/hexagonoids/frame/hud'
import { addScore } from '../../src/components/hexagonoids/frame/score'
import { nudgeAt } from '../../src/components/hexagonoids/render/camera'
import { createLists } from '../../src/components/hexagonoids/render/instances'

const rotation = Quaternion.Identity()

const show = (
  score: number,
  lives: number,
  distance = CAMERA_RADIUS,
  tilt = Quaternion.Identity()
) => {
  const lists = createLists()
  addScore(lists, { score, lives }, hudAt({ rotation, tilt, distance }))
  return lists
}

/** Right on the screen is -x. */
const placesOf = ({
  matrices,
  count,
}: {
  matrices: Float32Array
  count: number
}) => Array.from({ length: count }, (_, i) => -(matrices[i * 16 + 12] ?? 0))

it('writes the score with one digit after the other', () => {
  const { digits } = show(1230, 0)
  expect(digits.map(({ count }) => count)).toEqual([
    1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
  ])
  const [zero, one, two, three] = digits.map((list) => placesOf(list)[0] ?? 0)
  expect([one, two, three, zero]).toEqual(
    [zero, one, two, three].toSorted((a = 0, b = 0) => a - b)
  )
})

it('shows a ship for each life, side by side', () => {
  for (const lives of [0, 1, 2, 3]) {
    const places = placesOf(show(0, lives).ships.player.whole)
    expect(places).toHaveLength(lives)
    expect(places).toEqual(places.toSorted((a, b) => a - b))
    expect(new Set(places).size).toBe(lives)
  }
})

it('stays at its place on the screen when the camera goes away or leans', () => {
  /** What the camera has in front of it, as it sees it. */
  const fromCamera = (distance: number, tilt = Quaternion.Identity()) => {
    const { digits, ships } = show(1230, 3, distance, tilt)
    // The line of sight goes through the middle of the globe, and the camera is a little off the axis.
    const nudge = nudgeAt(distance)
    return [...digits, ships.player.whole].flatMap(({ matrices, count }) =>
      Array.from({ length: count }, (_, i) => {
        const [x = 0, y = 0, z = 0] = matrices.subarray(i * 16 + 12)
        const place = new Vector3(x, y - distance, z - nudge)
        const back = new Quaternion(-tilt.x, -tilt.y, -tilt.z, tilt.w)
        const seen = place.applyRotationQuaternion(back)
        return [seen.x, seen.y, seen.z]
      })
    )
  }
  const normal = fromCamera(CAMERA_RADIUS)
  expect(normal).toHaveLength(7)
  const tilt = Quaternion.RotationAxis(new Vector3(0.8, 0, -0.6), 0.3)
  for (const places of [
    fromCamera(9.5),
    fromCamera(13),
    fromCamera(CAMERA_RADIUS, tilt),
  ]) {
    for (const [i, place] of places.entries()) {
      for (const [axis, value] of place.entries()) {
        expect(value).toBeCloseTo(normal[i]?.[axis] ?? Number.NaN, 5)
      }
    }
  }
})
