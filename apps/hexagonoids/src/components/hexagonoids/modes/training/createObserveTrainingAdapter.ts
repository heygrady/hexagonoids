import {
  createTraining,
  type TrainingOptions,
} from '@heygrady/hexagonoids-demo'
import {
  type Champion,
  championExecutor,
  type EvolutionSession,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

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

export interface ObserveTrainingOptions extends Pick<
  TrainingOptions,
  'method' | 'seed'
> {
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
  let session: EvolutionSession | undefined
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
    async start({ generations, ...options }) {
      if (stopped) return
      emitStatus('training')

      session = createTraining({
        ...options,
        createWorker: () =>
          new Worker(new URL('./train.worker.ts', import.meta.url), {
            type: 'module',
          }),
        // The game that plays beside the training needs some of the processor too.
        threads: Math.max(1, navigator.hardwareConcurrency - 3),
        onGeneration: ({ number, champion }) => {
          generationTarget = Math.min(generations, number + 1)
          emitStatus('training')
          for (const listener of bestListeners) {
            listener({
              generation: number,
              fitness: champion.fitness,
              organism: champion,
            })
          }
        },
      })
      try {
        const reason = await session.evolve({ generations })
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
      await session?.stop()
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
