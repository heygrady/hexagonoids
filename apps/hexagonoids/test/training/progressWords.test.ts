import { expect, it } from 'vite-plus/test'

import {
  describeGrowth,
  describeProgress,
} from '../../src/components/hexagonoids/training/progressWords'

const progress = (generations: number, average?: number) => ({
  generations,
  average,
})

it('says how far the pilots are, in the points of the scoreboard', () => {
  expect(describeProgress(progress(12, 1262))).toEqual([
    '12 generations',
    'AI average 1,250',
  ])
  // Before the first trial is over.
  expect(describeProgress(progress(5))).toEqual(['5 generations'])
})

it.each([
  [
    progress(10, 700),
    progress(24, 1250),
    '14 new generations, AI average 700 to 1,250',
  ],
  [
    progress(10, 1240),
    progress(24, 1260),
    '14 new generations, AI average 1,250',
  ],
  // Populations that began in this round.
  [undefined, progress(9, 400), '9 new generations, AI average 400'],
  [progress(3), progress(9, 400), '6 new generations, AI average 400'],
  [undefined, progress(9), '9 new generations'],
  // They had no time to learn.
  [progress(10, 700), progress(10, 700), undefined],
  [progress(10, 700), undefined, undefined],
])('says what they learned in a round: %o to %o', (before, after, words) => {
  expect(describeGrowth(before, after)).toBe(words)
})
