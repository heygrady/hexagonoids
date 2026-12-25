import type { EvolutionCheckpoint } from '@neat-evolution/evolution-session'
import {
  createMessage,
  Handler,
  type HandlerBase,
} from '@neat-evolution/worker-runtime'

import { createSession, type SessionOptions } from './createSession.js'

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

/**
 * A worker finished a generation, and how many it has done for this request. The answer says whether
 * to go on.
 */
export const finishedGeneration = createMessage<
  { index: number; done: number },
  boolean
>('FINISHED_GENERATION')

/**
 * Lets a worker train populations.
 * @param {HandlerBase} handler - The messages of the worker
 */
export function registerTraining(handler: HandlerBase): void {
  handler.register(
    trainPopulation,
    async ({ index, generations, ...options }, { call }) => {
      let done = 0
      const session = createSession({
        ...options,
        onGeneration: async () => {
          done++
          const goOn = await call(finishedGeneration({ index, done }))
          if (!goOn) await session.stop()
        },
      })
      await session.evolve({ generations })
      return session.checkpoint
    }
  )
  handler.ready()
}

/** The whole body of a worker file for `Training`. */
export function serveTraining(): void {
  registerTraining(new Handler())
}
