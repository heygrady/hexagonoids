/**
 * A campaign goes from world to world, the weakest pilots first. On each the player has a game against the pilots who live there. Who
 * wins two of its three rounds goes on to the next world, and who does not tries again.
 */

import type { Round, World, WorldId } from '@heygrady/hexagonoids-engine'

import { type LeagueRow, TURNS } from '../league/league'
import { isRecord, readStored, writeStored } from '../utils/storage'
import { COLONY_IDS, type ColonyId, isColony } from '../worlds/colonies'
import { pointsOfRound } from './roundPoints'

export const CAMPAIGN_KEY = 'hexagonoids:campaign'

/** So many rounds of a game must be won. */
export const ROUNDS_TO_WIN = 2

/** A world goes past the next one in the order only if its pilots are better by this much. */
const CLEARLY = 1.1

/** What a world took that the player has won. */
export interface WonWorld {
  /** The points of its three rounds, only of the game that was won. */
  readonly points: number
  /** What the world's best pilot made in each round, summed across the three rounds. The first campaigns did not keep that. */
  readonly theirs?: number
  /** How many games it took. */
  readonly tries: number
}

export interface Campaign {
  /** All worlds, the weakest first. It stays as it was when the campaign began. */
  readonly order: readonly ColonyId[]
  /** The worlds that are won, from the first on. */
  readonly won: readonly WonWorld[]
  /** How many games the player has lost on the next one. */
  readonly lost: number
}

/**
 * How many pilots a world has, whatever its place is: as many as it can hold without a crowd in the picture. The more there are, the more
 * points they make together, so this decides how hard a world is.
 */
export function pilotsOn({ radius }: World): number {
  if (radius < 3) return 8
  return radius < 4 ? 9 : 10
}

/** The world that is next. Undefined when all are won. */
export const nextWorld = ({ order, won }: Campaign): ColonyId | undefined =>
  order[won.length]

export const campaignPoints = ({ won }: Campaign): number =>
  won.reduce((sum, { points }) => sum + points, 0)

/** How many of these rounds the player has won. */
export const roundsWon = (rounds: readonly Round[]): number =>
  rounds.filter((round) => pointsOfRound(round).isWon).length

/**
 * The worlds as they stand in the league, the weakest first. A world without enough turns in the arena keeps its place. So does one
 * that is only a little better than the next, or the order would change by chance.
 */
export function orderByLeague(
  before: readonly ColonyId[],
  rowOf: (world: ColonyId) => LeagueRow
): ColonyId[] {
  const strength = new Map<WorldId, number>()
  for (const world of before) {
    const { turns, middle } = rowOf(world)
    if (turns >= TURNS && middle !== undefined) strength.set(world, middle)
  }
  const known = before.filter((world) => strength.has(world))
  for (let pass = 0; pass < known.length; pass++) {
    for (let i = 1; i < known.length; i++) {
      const [first, second] = [known[i - 1], known[i]]
      if (first === undefined || second === undefined) continue
      const isBetter =
        (strength.get(first) ?? 0) > (strength.get(second) ?? 0) * CLEARLY
      if (isBetter) [known[i - 1], known[i]] = [second, first]
    }
  }
  return before.map((world) =>
    strength.has(world) ? (known.shift() ?? world) : world
  )
}

/** A campaign from the first world on. Before the first one, the worlds stand in the order of their orbits. */
export const newCampaign = (
  rowOf: (world: ColonyId) => LeagueRow,
  before: readonly ColonyId[] = COLONY_IDS
): Campaign => ({ order: orderByLeague(before, rowOf), won: [], lost: 0 })

/** The campaign after a game on its next world. */
export function afterGame(
  campaign: Campaign,
  rounds: readonly Round[]
): Campaign {
  if (nextWorld(campaign) === undefined) return campaign
  if (roundsWon(rounds) < ROUNDS_TO_WIN) {
    return { ...campaign, lost: campaign.lost + 1 }
  }
  let [points, theirs] = [0, 0]
  for (const round of rounds) {
    const made = pointsOfRound(round)
    points += made.mine
    theirs += made.theirs
  }
  const world = { points, theirs, tries: campaign.lost + 1 }
  return { ...campaign, won: [...campaign.won, world], lost: 0 }
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const isWonWorld = (value: unknown): value is WonWorld =>
  isRecord(value) &&
  isCount(value.points) &&
  (value.theirs === undefined || isCount(value.theirs)) &&
  isCount(value.tries)

/** What was saved. Undefined if there is none, or if it makes no sense. */
export function loadCampaign(): Campaign | undefined {
  const saved = readStored(CAMPAIGN_KEY)
  if (!isRecord(saved)) return undefined
  const { order, won, lost } = saved
  if (!Array.isArray(order) || !Array.isArray(won) || !isCount(lost)) {
    return undefined
  }
  const worlds = [...new Set(order.filter(isColony))]
  const isWhole = worlds.length === COLONY_IDS.length
  if (!isWhole || won.length > worlds.length || !won.every(isWonWorld)) {
    return undefined
  }
  return { order: worlds, won, lost }
}

export const saveCampaign = (campaign: Campaign): void => {
  writeStored(CAMPAIGN_KEY, campaign)
}
