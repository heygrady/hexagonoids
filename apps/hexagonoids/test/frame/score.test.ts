import { expect, it } from 'vite-plus/test'

import type {
  LineStyle,
  Pen,
} from '../../src/components/hexagonoids/frame/lines'
import {
  BURST_BAR,
  drawScore,
  SCORE,
} from '../../src/components/hexagonoids/frame/score'

interface DrawnRect {
  x: number
  y: number
  width: number
  height: number
  opacity: number
}

/** What it asks the pen to draw. */
function show(score: number, lives: number, burst = 1) {
  const words: Array<{
    text: string
    left: number
    bottom: number
    style: LineStyle
  }> = []
  const ships: Array<{ x: number; y: number; isUpright?: boolean }> = []
  const rects: DrawnRect[] = []
  const pen: Pen = {
    words: () => {},
    wordsAround: () => {},
    wordsFrom: (text, left, bottom, style) =>
      words.push({ text, left, bottom, style }),
    ship: (_, x, y, { isUpright }) => ships.push({ x, y, isUpright }),
    rect: (x, y, width, height, opacity) =>
      rects.push({ x, y, width, height, opacity }),
  }
  drawScore(pen, { score, lives, burst })
  return { words, ships, rects }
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

it('draws the burst bar outline, 3 tier ticks, and a fill proportional to burst between score and lives', () => {
  const empty = show(100, 3, 0)
  const half = show(100, 3, 0.5)
  const full = show(100, 3, 1)

  // 4 outline edges + 3 tick marks when empty
  expect(empty.rects).toHaveLength(7)
  // + 1 fill bar when half or full
  expect(half.rects).toHaveLength(8)
  expect(full.rects).toHaveLength(8)

  const halfFill = half.rects.at(-1)
  const fullFill = full.rects.at(-1)
  expect(halfFill).toBeDefined()
  expect(fullFill).toBeDefined()
  if (halfFill && fullFill) {
    expect(halfFill.width).toBeCloseTo(fullFill.width / 2, 6)
  }

  // Burst bar lies vertically between score baseline and lives row
  expect(BURST_BAR.y + BURST_BAR.height).toBeLessThan(SCORE.bottom)
  expect(full.ships[0]?.y).toBeLessThan(BURST_BAR.y)
})
