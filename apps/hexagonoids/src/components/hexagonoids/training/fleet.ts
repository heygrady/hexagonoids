import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import type { StaticExecutor } from '@neat-evolution/executor'

/** Which algorithm made a champion. */
const algorithmOf = ({ algorithm }: Champion) => {
  const found = Object.values(algorithms).find(({ id }) => id === algorithm)
  if (found === undefined) throw new Error(`No algorithm ${algorithm}`)
  return found
}

/** How many there are of each population. */
const HEROES = 3

interface Scale {
  /**
   * What the engine's rule-based pilot scores for this goal, measured as training measures a network: the average of
   * eight games.
   */
  average: number
  /** The standard deviation of that average. */
  spread: number
  /**
   * The part of its score that a champion also reaches in games that it has not seen. The rest is luck: it is the best of
   * 100 networks in the same few games. A hunter needs the most of it, because it seldom hits a ship.
   */
  withoutLuck: number
}

/** Measure these again when a goal, the rules of the arena or the hands of the pilots change. */
export const SCALES: Record<GoalName, Scale> = {
  hunter: { average: 700, spread: 360, withoutLuck: 0.38 },
  miner: { average: 2960, spread: 1150, withoutLuck: 0.58 },
  generalist: { average: 910, spread: 420, withoutLuck: 0.41 },
}
/**
 * The strength is an average of so many generations of each population. The champion's score jumps by luck, and with 10
 * generations the strength of pilots that were as good as before still fell by up to 0.4.
 */
const RECENT = 30

const mean = (numbers: number[]) =>
  numbers.reduce((sum, number) => sum + number, 0) / numbers.length

/**
 * The heroes: the best networks of the newest generations. A new one takes the place of the oldest of its population,
 * and not of the one with the lowest score. Each generation plays other games, so a high score is partly luck.
 *
 * A population is saved every few seconds. So on the way back to the arena it can be a little behind its heroes. A
 * champion of an earlier generation than those is ignored, until the population has caught up.
 */
export function createFleet() {
  const heroes = new Map<GoalName, Champion[]>()
  /** What the champions scored in training, the newest first. */
  const scores = new Map<GoalName, number[]>()
  let turn = 0

  return {
    add: (goal: GoalName, champion: Champion): void => {
      const old = heroes.get(goal) ?? []
      if (old[0] !== undefined && champion.generation < old[0].generation) {
        return
      }
      heroes.set(goal, [champion, ...old].slice(0, HEROES))
      const before = scores.get(goal) ?? []
      scores.set(goal, [champion.fitness, ...before].slice(0, RECENT))
    },

    /** How many generations the populations have evolved, all together. */
    generations: (): number =>
      [...heroes.values()].reduce(
        (sum, [newest]) => sum + (newest?.generation ?? 0),
        0
      ),

    /**
     * How good the heroes are at their goals, as a z-score. At 0 they are as good as the rule-based pilot, and at -1 they
     * are one standard deviation worse. That puts goals with other points on one scale.
     */
    strength: (): number | undefined => {
      // With only some of them, it would jump when the others come in.
      if (scores.size < GOAL_NAMES.length) return undefined
      const strengths = [...scores].map(([goal, list]) => {
        const { average, spread, withoutLuck } = SCALES[goal]
        return (mean(list) * withoutLuck - average) / spread
      })
      return Math.round(10 * mean(strengths)) / 10
    },

    /** The populations take turns, so that the ships of a game do not all fly in the same way. */
    pick: (): StaticExecutor | undefined => {
      const all = Array.from({ length: HEROES }, (_, age) =>
        GOAL_NAMES.flatMap((goal) => heroes.get(goal)?.[age] ?? [])
      ).flat()
      const next = all[turn++ % all.length]
      return next && championExecutor(algorithmOf(next), next)
    },
  }
}
