import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import type { StaticExecutor } from '@neat-evolution/executor'

import { METHODS } from './trainArenaPilots'

/** How many there are of each population. */
const HEROES = 3

/**
 * The heroes: the best networks of the newest generations. A new one takes the place of the oldest of its population,
 * and not of the one with the lowest score. Each generation plays other games, so a high score is partly luck.
 *
 * A player who comes back to the arena finds the heroes of the last visit there, while the populations start from
 * nothing. A champion of an earlier generation than those is ignored, until the new population has caught up.
 */
export function createFleet() {
  const heroes = new Map<GoalName, Champion[]>()
  let turn = 0

  return {
    add: (goal: GoalName, champion: Champion): void => {
      const old = heroes.get(goal) ?? []
      if (old[0] !== undefined && champion.generation < old[0].generation) {
        return
      }
      heroes.set(goal, [champion, ...old].slice(0, HEROES))
    },

    /** The populations take turns, so that the ships of a game do not all fly in the same way. */
    pick: (): StaticExecutor | undefined => {
      const all = Array.from({ length: HEROES }, (_, age) =>
        GOAL_NAMES.flatMap((goal) => {
          const champion = heroes.get(goal)?.[age]
          return champion === undefined ? [] : { goal, champion }
        })
      ).flat()
      const next = all[turn++ % all.length]
      return (
        next && championExecutor(algorithms[METHODS[next.goal]], next.champion)
      )
    },
  }
}
