import type { GoalName } from '@heygrady/hexagonoids-environment'
import { workerName } from '@heygrady/telemetry'
import {
  type Generation,
  PopulationWorker,
} from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

/**
 * The arena has a population for each goal, which goes on from the last visit, and one that starts from nothing. Those
 * of observe mode also start from nothing.
 */
export type PopulationName =
  | GoalName
  | `fresh:${GoalName}`
  | `observe:${AlgorithmName}`

/** What the page hears of a new generation. */
export interface GenerationReport extends Generation {
  /**
   * What the last champions of a population of the arena made with all of their ships, in worlds that did not choose them.
   * The newest comes first.
   */
  averages?: number[]
}

/**
 * Starts the workers in which pilots learn. `evolve` lets a population begin, and all that run share the
 * workers. `close` ends them all.
 */
export const startPopulations = (
  onGeneration: (name: PopulationName, generation: GenerationReport) => void
) =>
  new PopulationWorker<PopulationName>({
    createWorker: () =>
      new Worker(new URL('./population.worker.ts', import.meta.url), {
        ...(import.meta.env.TELEMETRY && { name: workerName() }),
        type: 'module',
      }),
    onGeneration,
  })
