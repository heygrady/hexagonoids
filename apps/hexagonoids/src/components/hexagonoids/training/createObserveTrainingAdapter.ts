import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

import { startPopulations } from './startPopulations'

export interface ObserveGenerationBestEvent {
  generation: number
  fitness: number
  organism: Champion
}

export interface ObserveTrainingStatusEvent {
  phase: 'training' | 'completed' | 'error'
  /** The generation that trains now. */
  generationTarget: number
  message?: string
}

export interface ObserveTrainingOptions {
  method: AlgorithmName
  generations: number
}

export interface ObserveTrainingAdapter {
  /** Trains until all generations are done, or until `stop()`. */
  start(options: ObserveTrainingOptions): Promise<void>
  stop(): Promise<void>
  onGenerationBest(cb: (evt: ObserveGenerationBestEvent) => void): () => void
  onStatus(cb: (evt: ObserveTrainingStatusEvent) => void): () => void
}

export function createObserveTrainingAdapter(): ObserveTrainingAdapter {
  let stopped = false
  let populations: ReturnType<typeof startPopulations> | undefined
  let generationTarget = 1

  const bestListeners = new Set<(evt: ObserveGenerationBestEvent) => void>()
  const statusListeners = new Set<(evt: ObserveTrainingStatusEvent) => void>()

  const emitStatus = (
    phase: ObserveTrainingStatusEvent['phase'],
    message?: string
  ) => {
    const evt = { phase, generationTarget, ...(message != null && { message }) }
    for (const listener of statusListeners) listener(evt)
  }

  return {
    async start({ generations, method }) {
      if (stopped) return
      emitStatus('training')

      populations = startPopulations((_name, { number, champion }) => {
        generationTarget = Math.min(generations, number + 1)
        emitStatus('training')
        for (const listener of bestListeners) {
          listener({
            generation: number,
            fitness: champion.fitness,
            organism: champion,
          })
        }
      })
      try {
        const reason = await populations.evolve(`observe:${method}`, {
          generations,
        })
        // The game that plays on has the processor for itself.
        await populations.close()
        if (reason === 'finished') emitStatus('completed')
      } catch (error) {
        emitStatus(
          'error',
          error instanceof Error ? error.message : 'Unknown training error'
        )
      }
    },

    async stop() {
      stopped = true
      await populations?.close()
    },

    onGenerationBest(cb) {
      bestListeners.add(cb)
      return () => {
        bestListeners.delete(cb)
      }
    },

    onStatus(cb) {
      statusListeners.add(cb)
      return () => {
        statusListeners.delete(cb)
      }
    },
  }
}

export function organismToExecutor(method: AlgorithmName, organism: Champion) {
  return championExecutor(algorithms[method], organism)
}
