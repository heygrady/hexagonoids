import { createMover } from '@heygrady/tictactoe-environment'
import {
  type Champion,
  championExecutor,
  type EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import {
  createMessage,
  Handler,
  type HandlerBase,
} from '@neat-evolution/worker-runtime'

import { createSession, type SessionOptions } from './createSession.js'
import { playoff } from './playoff.js'

export interface PopulationRequest extends Omit<
  SessionOptions,
  'onGeneration'
> {
  /** Which population this is. */
  index: number
  /** How many more generations to train. */
  generations: number
}

/** Trains one population in a worker, and gives what it needs to go on later. */
export const trainPopulation = createMessage<
  PopulationRequest,
  EvolutionCheckpoint | undefined
>('TRAIN_POPULATION')

/** A worker finished a generation, and how many it has done for this request. */
export const finishedGeneration = createMessage<{
  index: number
  done: number
}>('FINISHED_GENERATION')

/** Lets champions play the same new matches in a worker, and gives the place of the best one. */
export const holdPlayoff = createMessage<
  { algorithm: AlgorithmName; candidates: Champion[]; seed: string },
  number
>('HOLD_PLAYOFF')

/**
 * Lets a worker train populations and hold playoffs.
 * @param {HandlerBase} handler - The messages of the worker
 */
export function registerTraining(handler: HandlerBase): void {
  handler.register(
    trainPopulation,
    async ({ index, generations, ...options }, { send }) => {
      let done = 0
      const session = createSession({
        ...options,
        onGeneration: () => {
          done++
          send(finishedGeneration({ index, done }))
        },
      })
      await session.evolve({ generations })
      return session.checkpoint
    }
  )
  handler.register(holdPlayoff, ({ algorithm, candidates, seed }) =>
    playoff(
      candidates.map((candidate) =>
        createMover(championExecutor(algorithms[algorithm], candidate))
      ),
      seed
    )
  )
  handler.ready()
}

/** The whole body of a worker file for `Training`. */
export function serveTraining(): void {
  registerTraining(new Handler())
}
