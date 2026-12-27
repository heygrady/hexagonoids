import { expect, it } from 'vite-plus/test'

import type {
  LineStyle,
  Pen,
} from '../../src/components/hexagonoids/frame/lines'
import { drawScore } from '../../src/components/hexagonoids/frame/score'

/** What it asks the pen to draw. */
function show(score: number, lives: number) {
  const words: Array<{ text: string; left: number; style: LineStyle }> = []
  const ships: Array<{ x: number; y: number; isUpright?: boolean }> = []
  const pen: Pen = {
    words: () => {},
    wordsAround: () => {},
    wordsFrom: (text, left, _, style) => words.push({ text, left, style }),
    ship: (_, x, y, { isUpright }) => ships.push({ x, y, isUpright }),
  }
  drawScore(pen, { score, lives })
  return { words, ships }
}

it('writes the score from the left, so that only its end moves', () => {
  const [short, long] = [show(50, 0), show(1_234_500, 0)]
  expect(short.words.map(({ text }) => text)).toEqual(['50'])
  expect(long.words.map(({ text }) => text)).toEqual(['1234500'])
  expect(long.words[0]?.left).toBe(short.words[0]?.left)
})

it('shows an upright ship for each life, side by side, and never more than a new game has', () => {
  for (const [lives, shown] of [
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [10_000, 3],
  ] as const) {
    const { ships } = show(0, lives)
    expect(ships).toHaveLength(shown)
    expect(ships.every(({ isUpright }) => isUpright)).toBe(true)
    expect(new Set(ships.map(({ y }) => y)).size).toBeLessThanOrEqual(1)
    for (const [i, { x }] of ships.entries()) {
      expect(x - (ships[i - 1]?.x ?? -9)).toBeGreaterThan(0.05)
    }
  }
})
