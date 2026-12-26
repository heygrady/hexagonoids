import { expect, it } from 'vite-plus/test'

import { addScore } from '../../src/components/hexagonoids/frame/score'
import { createLists } from '../../src/components/hexagonoids/render/instances'

const north = { x: 0, y: 0, z: 0, w: 1 }

const show = (score: number, lives: number) => {
  const lists = createLists()
  addScore(lists, { score, lives }, north)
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
