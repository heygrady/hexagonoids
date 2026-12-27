/** How the screen speaks of a campaign. */

import {
  ARENA_ROUNDS,
  type WorldId,
  WORLDS,
} from '@heygrady/hexagonoids-engine'

import { type Campaign, nextWorld } from './campaign'

/** Where the player is in the campaign, such as `World 3 of 10`. */
export function describePlace({ order, won }: Campaign): string {
  return `World ${Math.min(won.length + 1, order.length)} of ${order.length}`
}

/** For the start screen: the world that is next, or that all of them are won. */
export function describeNext(campaign: Campaign): string {
  const next = nextWorld(campaign)
  if (next === undefined) return `All ${campaign.order.length} worlds won`
  return `${describePlace(campaign)}: ${WORLDS[next].name}`
}

/** Below the score, when all worlds are won: `All 10 worlds won in 14 games`. */
export function describeEnd(campaign: Campaign): string {
  const games = campaign.won.reduce((sum, { tries }) => sum + tries, 0)
  return `${describeNext(campaign)} in ${games} games`
}

/**
 * The line below the last board of a game: how it ended, and where the player goes now. `after` is the campaign by then. `opened` is
 * the world if this was the first time that it was won.
 */
export function describeOutcome(
  rounds: number,
  isWon: boolean,
  after: Campaign,
  opened?: WorldId
): string {
  const result = `You won ${rounds} of ${ARENA_ROUNDS}`
  if (!isWon) return `${result}. Again!`
  if (opened !== undefined) {
    return `${result}. ${WORLDS[opened].name} is open in the Arena`
  }
  const next = nextWorld(after)
  if (next === undefined) return `${result}. That was the last world!`
  return `${result}. Next: ${WORLDS[next].name}`
}
