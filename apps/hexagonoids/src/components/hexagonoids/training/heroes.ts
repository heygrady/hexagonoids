import {
  flyForGoal,
  type GoalName,
  GOALS,
} from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

/** A pilot that has flown many games that it had not seen before. */
export interface Hero {
  champion: Champion
  /** What its flights were worth, all together. */
  points: number
  flights: number
}

/** How many there are for each goal. */
export const HEROES = 3

/** How many games a pilot flies in one trial. */
export const TRIAL_FLIGHTS = 32

export const averageOf = ({ points, flights }: Hero): number => points / flights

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

/**
 * Lets the newest champion of a population fly new games, and gives the best pilots that there are then, the best first.
 *
 * What a champion scored in training is mostly luck: it is the best of 100 networks in the same few games. So that score
 * does not count here. The hero with the fewest flights flies the same games again, or one lucky trial would keep it on
 * the list for good.
 *
 * Between two flights it lets other work through.
 */
export async function tryOut(
  goal: GoalName,
  champion: Champion,
  heroes: readonly Hero[],
  nextSeed: () => string
): Promise<Hero[]> {
  const isKnown = heroes.some(
    (hero) => hero.champion.generation === champion.generation
  )
  const newOne = { champion, points: 0, flights: 0 }
  const all = isKnown ? [...heroes] : [...heroes, newOne]
  const leastTried = [...heroes].sort((a, b) => a.flights - b.flights)[0]
  const flying = all
    .filter((hero) => hero === newOne || hero === leastTried)
    .map((hero) => ({ hero, network: networkOf(hero.champion), points: 0 }))

  for (let i = 0; i < TRIAL_FLIGHTS; i++) {
    const seed = nextSeed()
    for (const each of flying) {
      each.points += flyForGoal(each.network, GOALS[goal], seed)
      await new Promise((resolve) => setTimeout(resolve))
    }
  }
  return all
    .map((hero) => {
      const flown = flying.find((each) => each.hero === hero)
      if (flown === undefined) return hero
      return {
        champion: hero.champion,
        points: hero.points + flown.points,
        flights: hero.flights + TRIAL_FLIGHTS,
      }
    })
    .sort((a, b) => averageOf(b) - averageOf(a))
    .slice(0, HEROES)
}
