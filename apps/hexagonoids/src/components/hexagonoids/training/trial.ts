import { PLAYER_STARTING_LIVES } from '@heygrady/hexagonoids-engine'
import {
  createNetworkPilot,
  flyTogether,
} from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

/** A trial takes so many worlds, */
const TRIAL_WORLDS = 4
/** and the pilot flies so often in each. */
const FLIGHTS = 8

/** The ships of an opponent before its points go back to 0: the first one, and its lives. */
const SHIPS = PLAYER_STARTING_LIVES + 1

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
 * Lets a champion fly in worlds that it has not seen before. Returns the points that it makes there with all ships of an opponent, on
 * average. Before each world, other work gets its turn.
 *
 * What it scored in training is mostly luck: it is the best of 100 networks that had only a few flights. So that score does not say
 * how good it is.
 */
export async function tryOut(
  champion: Champion,
  nextSeed: () => string
): Promise<number> {
  const network = networkOf(champion)
  let points = 0
  for (let world = 0; world < TRIAL_WORLDS; world++) {
    await new Promise((resolve) => setTimeout(resolve))
    const [flights = []] = flyTogether(
      [(game) => createNetworkPilot(network, game)],
      FLIGHTS,
      nextSeed()
    )
    for (const { score } of flights) points += score
  }
  return (points / (TRIAL_WORLDS * FLIGHTS)) * SHIPS
}
