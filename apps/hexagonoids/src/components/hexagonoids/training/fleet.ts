import type { GoalName } from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'
import type { StaticExecutor } from '@neat-evolution/executor'

import { averageOf, type Hero, networkOf } from './heroes'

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
  hunter: { average: 640, spread: 360, withoutLuck: 0.38 },
  miner: { average: 2990, spread: 1130, withoutLuck: 0.58 },
  generalist: { average: 820, spread: 420, withoutLuck: 0.41 },
}
const mean = (numbers: number[]) =>
  numbers.reduce((sum, number) => sum + number, 0) / numbers.length

/** How far pilots are. */
export interface Progress {
  /** How many generations they took. */
  generations: number
  /**
   * How good they are at their goals, as a z-score. At 0 they are as good as the rule-based pilot, and at -1 they are one
   * standard deviation worse. That puts goals with other points on one scale.
   */
  strength: number
}

/** How far the pilots for each goal are, as far as there are any. */
export type FleetProgress = Partial<Record<GoalName, Progress>>

/** How far the pilots for some of the goals are, all together. Undefined until there are pilots for each of them. */
export function together(
  fleet: FleetProgress,
  goals: readonly GoalName[]
): Progress | undefined {
  const all = goals.map((goal) => fleet[goal]).filter((p) => p !== undefined)
  // With only some of them, both numbers would jump when the others come in.
  if (all.length === 0 || all.length < goals.length) return undefined
  return {
    generations: all.reduce((sum, { generations }) => sum + generations, 0),
    strength: Math.round(10 * mean(all.map(({ strength }) => strength))) / 10,
  }
}

interface Squad {
  pilots: Champion[]
  /** How often one of them has taken a ship. */
  turn: number
}

/** The pilots of an arena: a squad for each goal. `onProgress` hears of each change. */
export function createFleet(onProgress: (progress: FleetProgress) => void) {
  const squads = new Map<GoalName, Squad>()
  let progress: FleetProgress = {}

  const setSquad = (goal: GoalName, pilots: Champion[], points: number) => {
    squads.set(goal, { pilots, turn: 0 })
    const { average, spread } = SCALES[goal]
    progress = {
      ...progress,
      [goal]: {
        generations: Math.max(...pilots.map(({ generation }) => generation)),
        strength: (points - average) / spread,
      },
    }
    onProgress(progress)
  }

  return {
    /**
     * The newest champion of a population flies all of its ships from now on. `scores` are what the last champions got in
     * training.
     */
    setNewest: (goal: GoalName, champion: Champion, scores: number[]): void =>
      setSquad(goal, [champion], mean(scores) * SCALES[goal].withoutLuck),

    /** Heroes take turns. Their points are from games that they were not picked for, so there is no luck in them. */
    setHeroes: (goal: GoalName, heroes: Hero[]): void =>
      setSquad(
        goal,
        heroes.map(({ champion }) => champion),
        mean(heroes.map(averageOf))
      ),

    /** A network for the next ship that flies for this goal. */
    pick: (goal: GoalName): StaticExecutor | undefined => {
      const squad = squads.get(goal)
      const next = squad?.pilots[squad.turn++ % squad.pilots.length]
      return next && networkOf(next)
    },
  }
}
