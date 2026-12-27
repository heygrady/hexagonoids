import type { GameState, PlayerState } from '@heygrady/hexagonoids-engine'
import type { StaticExecutor } from '@neat-evolution/executor'

import type { PopulationChoice } from '../menu/settings'
import { recordLesson } from '../telemetry/recordLesson'
import { CREW } from './crew'
import { createFleet, type FleetProgress } from './fleet'
import { type LearnOnDeath, learnOnDeath } from './learnOnDeath'
import { type PopulationId, populationOf } from './populations'
import { loadCrew, loadHeroes, loadNewest } from './savedPopulations'
import { type PilotsName, startPopulations } from './startPopulations'

/** The pilots of a visit to the arena, and what they learn there. */
export interface ArenaPilots {
  /**
   * The game is with these populations from now on. Only their pilots are read from the storage. A population that has the game
   * for itself flies with several networks, or all ships would do the same.
   */
  enter: (crews: readonly PopulationId[]) => void
  /** A network for a new ship. Without one, the rule-based pilot flies. */
  pick: (player: PlayerState) => StaticExecutor | undefined
  /** Call this after each step of the game. */
  look: (state: GameState) => void
  /** The game stands still, or is over. */
  rest: () => void
  /** Resolves when everything is saved and the workers are gone. */
  end: () => Promise<void>
}

/**
 * - `current`: the populations that go on from the last visit.
 * - `fresh`: populations that start from nothing, and of which nothing is saved. Make new pilots for each game.
 * - `heroes`: the best pilots of the current populations so far. They learn nothing, so no worker starts. For a population
 *   without heroes, the newest pilot flies.
 */
export function createArenaPilots(
  population: PopulationChoice,
  onProgress: (progress: FleetProgress) => void
): ArenaPilots {
  const fleet = createFleet(onProgress)
  /** How many different networks each population flies with, for those that were in a game on this visit. */
  const sizes = new Map<PopulationId, number>()
  /** Those that have learned something on this visit. */
  const known = new Set<PopulationId>()
  let learning: LearnOnDeath | undefined

  const load = async (id: PopulationId, size: number) => {
    const newest = await loadNewest(id)
    const heroes = population === 'heroes' ? await loadHeroes(id) : []
    const [, ...others] = size > 1 ? await loadCrew(id) : []
    // By now the population can be further than what was saved.
    if (known.has(id)) return
    if (heroes.length > 0) fleet.setHeroes(id, heroes, newest?.origin)
    else if (newest !== undefined) fleet.setNewest(id, newest, size, others)
  }

  if (population !== 'heroes') {
    const isFresh = population === 'fresh'
    learning = learnOnDeath({
      start: startPopulations,
      populationOf: (player): PilotsName | undefined => {
        const id = populationOf(player)
        return id && isFresh ? `fresh:${id}` : id
      },
      onGeneration: (name, { champion, averages = [], origin }) => {
        const id = name.replace('fresh:', '') as PopulationId
        const newest = { champion, averages, ...(origin && { origin }) }
        known.add(id)
        fleet.setNewest(id, newest, sizes.get(id))
      },
      onLesson: import.meta.env.TELEMETRY ? recordLesson : undefined,
    })
  }

  return {
    enter: (crews) => {
      // Nobody learns on a world that the player has left.
      learning?.rest()
      const size = crews.length === 1 ? CREW : 1
      for (const id of crews) {
        if (sizes.has(id)) continue
        sizes.set(id, size)
        if (population !== 'fresh') void load(id, size)
      }
    },
    pick: (player) => {
      const id = populationOf(player)
      return id && fleet.pick(id)
    },
    look: (state) => learning?.look(state),
    rest: () => learning?.rest(),
    end: async () => learning?.end(),
  }
}
