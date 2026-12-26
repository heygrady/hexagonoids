import { expect, it } from 'vite-plus/test'

import {
  describeGrowth,
  describeProgress,
} from '../../src/components/hexagonoids/training/progressWords'

const progress = (generations: number, strength: number) => ({
  generations,
  strength,
})

it('says how far the pilots are', () => {
  expect(describeProgress(progress(12, 0.4))).toEqual([
    '12 generations',
    'AI strength +0.4',
  ])
})

it.each([
  [
    progress(10, -1.2),
    progress(24, 0.6),
    '14 new generations, AI strength -1.2 to +0.6',
  ],
  [
    progress(10, 0.6),
    progress(24, 0.6),
    '14 new generations, AI strength +0.6',
  ],
  // A population that began in this round.
  [undefined, progress(9, -1), '9 new generations, AI strength -1.0'],
  // Heroes learn nothing.
  [progress(10, 0.6), progress(10, 0.6), undefined],
  [progress(10, 0.6), undefined, undefined],
])('says what they learned in a round: %o to %o', (before, after, words) => {
  expect(describeGrowth(before, after)).toBe(words)
})
