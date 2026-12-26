import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import type { StaticExecutor } from '@neat-evolution/executor'

/** How many there are of each population. */
const HEROES = 3

/**
 * The heroes: the best networks of the newest generations. A new one takes the place of the oldest of its population,
 * and not of the one with the lowest score. Each generation plays other games, so a high score is partly luck.
 */
export function createFleet() {
  const heroes = new Map<GoalName, Champion[]>()
  let turn = 0

  return {
    add: (goal: GoalName, champion: Champion): void => {
      const newestFirst = [champion, ...(heroes.get(goal) ?? [])]
      heroes.set(goal, newestFirst.slice(0, HEROES))
    },

    /** The populations take turns, so that the ships of a game do not all fly in the same way. */
    pick: (): StaticExecutor | undefined => {
      const all = Array.from({ length: HEROES }, (_, age) =>
        GOAL_NAMES.flatMap((goal) => heroes.get(goal)?.[age] ?? [])
      ).flat()
      const champion = all[turn++ % all.length]
      return champion && championExecutor(algorithms.NEAT, champion)
    },
  }
}
