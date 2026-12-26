import { PLAYER_STARTING_LIVES } from '@heygrady/hexagonoids-engine'
import {
  type CreatePilot,
  createNetworkPilot,
  flyTogether,
} from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

/** A pilot that has flown in many worlds that it had not seen before. */
export interface Hero {
  champion: Champion
  /** The points of all its flights together, as on the scoreboard. */
  points: number
  flights: number
}

/** What came out of a trial. */
export interface Trial {
  /** The best pilots that there are now, the best first. */
  heroes: Hero[]
  /** What the champion made with all of its ships, on average. */
  average: number
}

/** How many there are for each goal. */
export const HEROES = 3

/** A trial takes so many worlds, */
const TRIAL_WORLDS = 4
/** and a pilot flies so often in each. */
const FLIGHTS = 8
export const TRIAL_FLIGHTS = TRIAL_WORLDS * FLIGHTS

/** The ships of an opponent before its points go back to 0: the first one, and its lives. */
const SHIPS = PLAYER_STARTING_LIVES + 1

/** What so many points in so many flights are with all ships of an opponent. */
const withAllShips = (points: number, flights: number) =>
  (points / flights) * SHIPS

export const averageOf = ({ points, flights }: Hero): number =>
  withAllShips(points, flights)

/** Turns a champion into a network. Throws when another version of neat-js made it. */
export function networkOf(champion: Champion) {
  const algorithm = Object.values(algorithms).find(
    ({ id }) => id === champion.algorithm
  )
  if (algorithm === undefined) {
    throw new Error(`No algorithm ${champion.algorithm}`)
  }
  return championExecutor(algorithm, champion)
}

/** The points of each of these pilots in some new worlds, which they share. Before each world, other work gets its turn. */
async function pointsInNewWorlds(
  champions: readonly Champion[],
  nextSeed: () => string
): Promise<number[]> {
  const pilots = champions.map(networkOf).map(
    (network): CreatePilot =>
      (game) =>
        createNetworkPilot(network, game)
  )
  const points = champions.map(() => 0)
  for (let world = 0; world < TRIAL_WORLDS; world++) {
    await new Promise((resolve) => setTimeout(resolve))
    const flown = flyTogether(pilots, FLIGHTS, nextSeed())
    for (const [i, flights] of flown.entries()) {
      for (const { score } of flights) points[i] = (points[i] ?? 0) + score
    }
  }
  return points
}

/**
 * Lets a champion of a population fly in new worlds, and finds the best pilots that there are then.
 *
 * What it scored in training is mostly luck: it is the best of 100 networks that had only a few flights. So that score does
 * not count here. The hero with the fewest flights flies again, in the same worlds, or one lucky trial would keep it on the
 * list for good.
 */
export async function tryOut(
  champion: Champion,
  heroes: readonly Hero[],
  nextSeed: () => string
): Promise<Trial> {
  const known = heroes.find(
    (hero) => hero.champion.generation === champion.generation
  )
  const newest = known ?? { champion, points: 0, flights: 0 }
  const others = heroes.filter((hero) => hero !== newest)
  const [leastTried] = [...others].sort((a, b) => a.flights - b.flights)
  const flying = leastTried ? [newest, leastTried] : [newest]

  const points = await pointsInNewWorlds(
    flying.map((hero) => hero.champion),
    nextSeed
  )
  const flown = flying.map((hero, i) => ({
    ...hero,
    points: hero.points + (points[i] ?? 0),
    flights: hero.flights + TRIAL_FLIGHTS,
  }))
  const resting = others.filter((hero) => hero !== leastTried)
  return {
    heroes: [...flown, ...resting]
      .sort((a, b) => averageOf(b) - averageOf(a))
      .slice(0, HEROES),
    average: withAllShips(points[0] ?? 0, TRIAL_FLIGHTS),
  }
}
