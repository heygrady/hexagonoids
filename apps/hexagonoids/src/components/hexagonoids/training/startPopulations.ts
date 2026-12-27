import { workerName } from '@heygrady/telemetry'
import {
  type Generation,
  PopulationWorker,
} from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

import type { PopulationId } from './populations'
import type { Origin } from './savedPopulations'

/** Each population goes on from the last visit, and has a fresh one next to it that starts from nothing. */
export type PilotsName = PopulationId | `fresh:${PopulationId}`

/** The populations of observe mode also start from nothing. They have no pilots for a game. */
export type PopulationName = PilotsName | `observe:${AlgorithmName}`

/** What the page hears of a new generation. */
export interface GenerationReport extends Generation {
  /**
   * What the last champions of a population of the arena made with all of their ships, in worlds that did not choose them.
   * The newest comes first.
   */
  averages?: number[]
  /** The population on Earth that it began as a copy of. */
  origin?: Origin
}

/**
 * Starts the workers in which pilots learn. `evolve` lets a population begin, and all that run share the
 * workers. `close` ends them all.
 */
export const startPopulations = <Name extends PopulationName>(
  onGeneration: (name: Name, generation: GenerationReport) => void
) =>
  new PopulationWorker<Name>({
    createWorker: () =>
      new Worker(new URL('./population.worker.ts', import.meta.url), {
        ...(import.meta.env.TELEMETRY && { name: workerName() }),
        type: 'module',
      }),
    onGeneration,
  })
