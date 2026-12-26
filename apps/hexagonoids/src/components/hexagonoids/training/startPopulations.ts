import type { GoalName } from '@heygrady/hexagonoids-environment'
import {
  PopulationWorker,
  type PopulationWorkerOptions,
} from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

/** What it is trained for, and how. */
export type PopulationName = `${GoalName}:${AlgorithmName}`

/**
 * Starts the workers in which pilots learn, from nothing. `evolve` lets a population begin, and all that run share the
 * workers. `close` ends them all.
 */
export const startPopulations = (
  onGeneration: PopulationWorkerOptions<PopulationName>['onGeneration']
) =>
  new PopulationWorker<PopulationName>({
    createWorker: () =>
      new Worker(new URL('./population.worker.ts', import.meta.url), {
        type: 'module',
      }),
    ...(onGeneration !== undefined && { onGeneration }),
  })
