import type { GoalName } from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'
import type { StaticExecutor } from '@neat-evolution/executor'

import { averageOf, type Hero, networkOf } from './heroes'
import type { Newest } from './savedPopulations'

const mean = (numbers: number[]) =>
  numbers.reduce((sum, number) => sum + number, 0) / numbers.length

/** How far pilots are. */
export interface Progress {
  /** How many generations they took. */
  generations: number
  /**
   * The points that a pilot makes on the scoreboard with all of its ships, on average. They come from worlds that did not
   * choose it, see `tryOut`. Undefined until the first trial is over.
   */
  average: number | undefined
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
  const averages = all.flatMap(({ average }) => average ?? [])
  return {
    generations: all.reduce((sum, { generations }) => sum + generations, 0),
    average: averages.length < all.length ? undefined : mean(averages),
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

  const setSquad = (goal: GoalName, pilots: Champion[], averages: number[]) => {
    squads.set(goal, { pilots, turn: 0 })
    progress = {
      ...progress,
      [goal]: {
        generations: Math.max(...pilots.map(({ generation }) => generation)),
        average: averages.length > 0 ? mean(averages) : undefined,
      },
    }
    onProgress(progress)
  }

  return {
    /** The newest champion of a population flies all of its ships from now on. */
    setNewest: (goal: GoalName, { champion, averages }: Newest): void =>
      setSquad(goal, [champion], averages),

    /** Heroes take turns. Their average is a little too high, because the trials also choose who is a hero. */
    setHeroes: (goal: GoalName, heroes: Hero[]): void =>
      setSquad(
        goal,
        heroes.map(({ champion }) => champion),
        heroes.map(averageOf)
      ),

    /** A network for the next ship that flies for this goal. */
    pick: (goal: GoalName): StaticExecutor | undefined => {
      const squad = squads.get(goal)
      const next = squad?.pilots[squad.turn++ % squad.pilots.length]
      return next && networkOf(next)
    },
  }
}
