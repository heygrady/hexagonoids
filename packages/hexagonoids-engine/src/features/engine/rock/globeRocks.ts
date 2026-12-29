import { ALONE_MOST_ROCKS } from '../constants.js'
import type { GameState } from '../types.js'

/** `rockAmount` for a world as large as Home. */
function amountOnEarth(game: GameState): number {
  const { endedAt, globeRocks, now, rockGrowth, roundStartedAt } = game
  if (rockGrowth === 0 || roundStartedAt === null) return globeRocks
  if (game.nextRoundAt !== null) return globeRocks
  const minutes = ((endedAt ?? now) - roundStartedAt) / 60_000
  const grown = globeRocks + rockGrowth * minutes
  return Math.max(globeRocks, Math.min(ALONE_MOST_ROCKS, grown))
}

/**
 * Effective surface area for rock counts. Worlds as large as Home or larger scale linearly with `surface`; smaller
 * worlds use a gentler sub-linear curve so Ultima and Pale keep rich rock presence without becoming empty.
 */
export const rockSurface = (surface: number): number =>
  surface >= 1 ? surface : surface ** 0.72

/**
 * How much rock there should be on the globe now, counted in large ones. For a person who is alone it grows from the start of
 * a round to its end, and never beyond `ALONE_MOST_ROCKS`. For the next round it is back at the start, already while that
 * counts down. Large worlds scale linearly with `surface`; smaller worlds use `rockSurface`.
 */
export const rockAmount = (game: GameState): number =>
  amountOnEarth(game) * rockSurface(game.world.surface)
