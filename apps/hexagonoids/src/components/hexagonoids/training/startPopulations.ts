import type { GoalName } from '@heygrady/hexagonoids-environment'
import {
  PopulationWorker,
  type PopulationWorkerOptions,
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

/**
 * Starts the workers in which pilots learn. `evolve` lets a population begin, and all that run share the
 * workers. `close` ends them all.
 */
export const startPopulations = (
  onGeneration: NonNullable<
    PopulationWorkerOptions<PopulationName>['onGeneration']
  >
) =>
  new PopulationWorker<PopulationName>({
    createWorker: () =>
      new Worker(new URL('./population.worker.ts', import.meta.url), {
        type: 'module',
      }),
    onGeneration,
  })
