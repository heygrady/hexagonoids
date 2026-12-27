/** How the screen speaks of the pilots' progress. To say it in another number, change it here. */

import type { Progress } from './fleet'

/** The smallest rock is worth so much. All points on the scoreboard are a multiple of it. */
const SMALLEST = 50

/** Such as 1,250. */
const roundPoints = (points: number): string =>
  (SMALLEST * Math.round(points / SMALLEST)).toLocaleString('en')

/** The lines in the corner of the arena. */
export const describeProgress = ({
  generations,
  average,
}: Progress): string[] => [
  `${generations} generations`,
  ...(average === undefined ? [] : [`AI average ${roundPoints(average)}`]),
]

/** What the pilots have learned in a round. Undefined if that is nothing. */
export function describeGrowth(
  before: Progress | undefined,
  after: Progress | undefined
): string | undefined {
  if (after === undefined) return undefined
  const generations = after.generations - (before?.generations ?? 0)
  if (generations <= 0) return undefined
  const learned = `${generations} new generations`
  if (after.average === undefined) return learned
  const now = roundPoints(after.average)
  const was =
    before?.average === undefined ? undefined : roundPoints(before.average)
  const average = was === undefined || was === now ? now : `${was} to ${now}`
  return `${learned}, AI average ${average}`
}
