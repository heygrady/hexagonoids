import type { Champion } from '@neat-evolution/evolution-session'
import type { StaticExecutor } from '@neat-evolution/executor'

import { averageOf, type Hero, networkOf } from './heroes'
import type { PopulationId } from './populations'
import type { Newest, Origin } from './savedPopulations'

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

/** How far each population is, as far as there are pilots of it. */
export type FleetProgress = Partial<
  Record<PopulationId, Progress & { origin?: Origin | undefined }>
>

/**
 * How far some of the populations are, all together. Undefined until there are pilots of each of them.
 *
 * Several worlds can have begun as copies of one population on Home. Its generations count once.
 */
export function together(
  fleet: FleetProgress,
  populations: readonly PopulationId[]
): Progress | undefined {
  const all = populations.map((id) => fleet[id]).filter((p) => p !== undefined)
  // With only some of them, both numbers would jump when the others come in.
  if (all.length === 0 || all.length < populations.length) return undefined
  const inherited = new Map<string, number>()
  let generations = 0
  for (const { generations: number, origin } of all) {
    const before = Math.min(number, origin?.generations ?? 0)
    generations += number - before
    if (origin === undefined) continue
    const others = inherited.get(origin.goal) ?? 0
    inherited.set(origin.goal, Math.max(before, others))
  }
  for (const number of inherited.values()) generations += number
  const averages = all.flatMap(({ average }) => average ?? [])
  return {
    generations,
    average: averages.length < all.length ? undefined : mean(averages),
  }
}

interface Squad {
  /** The next one to take a ship is the first of them, then the second, and so on. */
  pilots: Champion[]
  /** How often one of them has taken a ship. */
  turn: number
}

/** The pilots of a game: a squad of each population. `onProgress` hears of each change. */
export function createFleet(onProgress: (progress: FleetProgress) => void) {
  const squads = new Map<PopulationId, Squad>()
  let progress: FleetProgress = {}

  const setSquad = (
    id: PopulationId,
    pilots: Champion[],
    averages: number[],
    origin: Origin | undefined
  ) => {
    squads.set(id, { pilots, turn: 0 })
    progress = {
      ...progress,
      [id]: {
        generations: Math.max(...pilots.map(({ generation }) => generation)),
        average: averages.length > 0 ? mean(averages) : undefined,
        origin,
      },
    }
    onProgress(progress)
  }

  return {
    /**
     * A population has a new champion, who flies its next ship. The squad has `size` different networks, or fewer until there are
     * so many. Without `others`, those who flew before the new one stay in it.
     */
    setNewest: (
      id: PopulationId,
      { champion, averages, origin }: Newest,
      size = 1,
      others = squads.get(id)?.pilots ?? []
    ): void =>
      setSquad(id, [champion, ...others].slice(0, size), averages, origin),

    /** Heroes take turns. Their average is a little too high, because the trials also choose who is a hero. */
    setHeroes: (id: PopulationId, heroes: Hero[], origin?: Origin): void =>
      setSquad(
        id,
        heroes.map(({ champion }) => champion),
        heroes.map(averageOf),
        origin
      ),

    /** A network for the next ship of this population. */
    pick: (id: PopulationId): StaticExecutor | undefined => {
      const squad = squads.get(id)
      const next = squad?.pilots[squad.turn++ % squad.pilots.length]
      return next && networkOf(next)
    },
  }
}
