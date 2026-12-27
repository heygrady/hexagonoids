/**
 * The worlds that the player has ever won in a campaign. They are open in the arena from then on. So they are kept apart from the
 * campaign, which can start over.
 */

import type { WorldId } from '@heygrady/hexagonoids-engine'

import { readStored, writeStored } from '../utils/storage'
import { type ColonyId, isColony } from '../worlds/colonies'
import { WORLD_ORDER } from '../worlds/solarSystem'
import type { Campaign } from './campaign'

export const WON_WORLDS_KEY = 'hexagonoids:won-worlds'

/** Together with those that the campaign has won by now. */
const addWon = (
  before: readonly ColonyId[],
  { order, won }: Campaign
): ColonyId[] => [...new Set([...before, ...order.slice(0, won.length)])]

const read = (): ColonyId[] => {
  const saved = readStored(WON_WORLDS_KEY)
  return Array.isArray(saved) ? saved.filter(isColony) : []
}

/** What was saved. The first campaigns did not write it down, so what this one has won counts too. */
export const loadWonWorlds = (campaign: Campaign): ColonyId[] =>
  addWon(read(), campaign)

/** Save the known ones and those that the campaign has won by now. Returns all of them. */
export function keepWonWorlds(
  known: readonly ColonyId[],
  campaign: Campaign
): ColonyId[] {
  // Another tab can have won one, too.
  const all = addWon([...read(), ...known], campaign)
  writeStored(WON_WORLDS_KEY, all)
  return all
}

/** Some worlds in the order of their orbits. */
export const byOrbit = (worlds: readonly WorldId[]): WorldId[] =>
  WORLD_ORDER.filter((world) => worlds.includes(world))
