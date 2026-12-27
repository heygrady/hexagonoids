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
 *
 * `crews` are the populations that can have ships. Only their pilots are read from the storage. A population that has the
 * game for itself flies with several networks, or all ships would do the same.
 */
export function createArenaPilots(
  population: PopulationChoice,
  crews: readonly PopulationId[],
  onProgress: (progress: FleetProgress) => void
): ArenaPilots {
  const isAlone = crews.length === 1
  const fleet = createFleet(onProgress, isAlone ? CREW : 1)
  /** Those that have learned something on this visit. */
  const known = new Set<PopulationId>()
  let learning: LearnOnDeath | undefined

  const load = async (id: PopulationId) => {
    const newest = await loadNewest(id)
    const heroes = population === 'heroes' ? await loadHeroes(id) : []
    const [, ...others] = isAlone ? await loadCrew(id) : []
    // By now the population can be further than what was saved.
    if (known.has(id)) return
    if (heroes.length > 0) fleet.setHeroes(id, heroes, newest?.origin)
    else if (newest !== undefined) fleet.setNewest(id, newest, others)
  }

  if (population !== 'fresh') for (const id of crews) void load(id)
  if (population !== 'heroes') {
    const isFresh = population === 'fresh'
    learning = learnOnDeath({
      start: startPopulations,
      populationOf: (player): PilotsName | undefined => {
        const id = populationOf(player)
        return id && isFresh ? `fresh:${id}` : id
      },
      onGeneration: (name, { champion, averages = [], origin }) => {
        const id = crews.find((id) => name === id || name === `fresh:${id}`)
        if (id === undefined) return
        known.add(id)
        fleet.setNewest(id, { champion, averages, ...(origin && { origin }) })
      },
      onLesson: import.meta.env.TELEMETRY ? recordLesson : undefined,
    })
  }

  return {
    pick: (player) => {
      const id = populationOf(player)
      return id && fleet.pick(id)
    },
    look: (state) => learning?.look(state),
    rest: () => learning?.rest(),
    end: async () => learning?.end(),
  }
}
