/** What a player who is alone plays for: the points of all rounds together, and the best that they have been so far. */

/** Below the result of a round. Undefined when it would only say again what is above it. */
export function describeTotal(
  total: number,
  rounds: number,
  best: number | undefined
): string | undefined {
  const goal =
    best === undefined ? undefined : total > best ? 'new best' : `best ${best}`
  if (rounds > 1) return [`Total ${total}`, goal].filter(Boolean).join(', ')
  return goal && goal.charAt(0).toUpperCase() + goal.slice(1)
}

/** Below the result of a game. `isNewBest` says that this one is better. */
export function describeBest(
  best: number | undefined,
  isNewBest: boolean
): string | undefined {
  if (best === undefined) return undefined
  return isNewBest ? `Best before ${best}` : `Your best ${best}`
}
