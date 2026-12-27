import { expect, it } from 'vite-plus/test'

import {
  describeBest,
  describeTotal,
} from '../../src/components/hexagonoids/arena/aloneNews'

it.each([
  // After the first round, the total is the line above.
  [700, 1, undefined, undefined],
  [700, 1, 45_200, 'Best 45200'],
  [46_000, 1, 45_200, 'New best'],
  [700, 2, undefined, 'Total 700'],
  [700, 2, 45_200, 'Total 700, best 45200'],
  [45_200, 2, 45_200, 'Total 45200, best 45200'],
  [46_000, 2, 45_200, 'Total 46000, new best'],
])(
  'says after a round, for %i points in %i rounds and a best of %s: %s',
  (total, rounds, best, words) => {
    expect(describeTotal(total, rounds, best)).toBe(words)
  }
)

it('says after a game what the best is, or what it was', () => {
  expect(describeBest(undefined, true)).toBeUndefined()
  expect(describeBest(45_200, false)).toBe('Your best 45200')
  expect(describeBest(45_200, true)).toBe('Best before 45200')
})
