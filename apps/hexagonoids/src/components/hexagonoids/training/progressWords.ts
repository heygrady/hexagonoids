/** How the screen speaks of the pilots' progress. To say it in another number, change it here. */

import type { Progress } from './fleet'

/** Such as -1.2, 0.0 and +0.4. */
const withSign = new Intl.NumberFormat('en', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})

export const strengthOf = ({ strength }: Progress): string =>
  withSign.format(strength)

/** The two lines in the corner of the arena. */
export const describeProgress = (progress: Progress): string[] => [
  `${progress.generations} generations`,
  `AI strength ${strengthOf(progress)}`,
]

/** What the pilots have learned in a round. Undefined if that is nothing. */
export function describeGrowth(
  before: Progress | undefined,
  after: Progress | undefined
): string | undefined {
  if (after === undefined) return undefined
  const generations = after.generations - (before?.generations ?? 0)
  if (generations <= 0) return undefined
  const now = strengthOf(after)
  const was = before && strengthOf(before)
  const strength = was === undefined || was === now ? now : `${was} to ${now}`
  return `${generations} new generations, AI strength ${strength}`
}
