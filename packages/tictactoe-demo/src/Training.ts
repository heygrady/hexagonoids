import type { Activation } from '@neat-evolution/core'
import {
  type Champion,
  championExecutor,
  type EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import { createRNG } from '@neat-evolution/utils'
import {
  type AppWorker,
  createInlineWorker,
  Dispatcher,
  hardwareConcurrency,
  WorkerPool,
} from '@neat-evolution/worker-runtime'

import { createSession } from './createSession.js'
import {
  finishedGeneration,
  holdPlayoff,
  registerTraining,
  trainPopulation,
} from './trainPopulation.js'

/** After how many generations the champion is chosen again. */
const ROUND = 10

export interface TrainingOptions {
  algorithm: AlgorithmName
  /** The activation of hidden neurons. Left out, it is the default of neat-js. */
  hiddenActivation?: Activation
  /**
   * Starts a worker whose file calls `serveTraining`. Without it, everything runs in this thread.
   */
  createWorker?: () => AppWorker
  /**
   * How many populations learn, each on its own and in its own worker. A population sometimes gets
   * stuck with a hole in its game, and rarely do all of them. 4 by default, or fewer when the
   * machine has less than 5 cores.
   */
  populations?: number
  /** The same seed gives the same champion. */
  seed?: string
  /** What `training.saved` was earlier, or anything else that was in storage. */
  saved?: unknown
  /** Called when all populations have finished a generation. */
  onGeneration?: (generation: number) => void
}

/** A training as plain data, to store anywhere. */
export interface SavedTraining {
  seed: string
  /** How many generations it has trained. */
  generation: number
  /** The strongest network. Its `generation` counts from the start of the training. */
  champion: Champion
  populations: EvolutionCheckpoint[]
}

/** Evolves tic-tac-toe players, and picks the one to play against. */
export class Training {
  /** Why the given `saved` was not used. `undefined` when it was, or when there was none. */
  readonly ignored: string | undefined

  private readonly options: TrainingOptions
  private readonly seed: string
  private readonly count: number
  private last: SavedTraining | undefined
  private running: Promise<void> | undefined
  private workers: Dispatcher | undefined

  constructor(options: TrainingOptions) {
    this.options = options
    if (options.saved !== undefined) {
      const read = this.read(options.saved)
      if (typeof read === 'string') this.ignored = read
      else this.last = read
    }
    this.seed = this.last?.seed ?? options.seed ?? createRNG().toSeed()
    this.count =
      this.last?.populations.length ??
      options.populations ??
      Math.max(1, Math.min(4, hardwareConcurrency - 1))
  }

  /** The strongest network so far. `undefined` before the first training. */
  get champion(): Champion | undefined {
    return this.last?.champion
  }

  /** How many generations it has trained. */
  get generation(): number {
    return this.last?.generation ?? 0
  }

  /** What to store, to go on from here later. */
  get saved(): SavedTraining | undefined {
    return this.last
  }

  /**
   * Trains every population, and picks the champion again. Workers live only while this runs.
   * @param {number} generations - How many more generations
   */
  async evolve(generations: number): Promise<void> {
    if (this.running !== undefined) {
      throw new Error('This training is already running')
    }
    this.running = this.run(generations)
    try {
      await this.running
    } finally {
      this.running = undefined
    }
  }

  /**
   * Ends `evolve` at once, also in the middle of a slow generation. What was learned since the
   * champion was last chosen is lost, 10 generations at most.
   */
  async stop(): Promise<void> {
    const { workers, running } = this
    this.workers = undefined
    await workers?.terminate()
    await running?.catch(() => undefined)
  }

  private async run(generations: number): Promise<void> {
    const { createWorker, onGeneration } = this.options
    const workers = new Dispatcher(
      new WorkerPool({
        createWorker:
          createWorker ?? (() => createInlineWorker(registerTraining)),
        threadCount: this.count,
      })
    )
    this.workers = workers
    const wasStopped = () => this.workers !== workers
    const reached = new Array<number>(this.count).fill(0)
    workers.addMessageHandler(finishedGeneration, ({ payload }) => {
      const before = Math.min(...reached)
      reached[payload.index] = payload.done
      const all = Math.min(...reached)
      if (all > before) onGeneration?.(this.generation + all)
    })

    try {
      for (let left = generations; left > 0; left -= ROUND) {
        reached.fill(0)
        const round = Math.min(left, ROUND)
        const populations = await this.trainAll(workers, round)
        this.last = await this.choose(workers, populations, round)
      }
    } catch (error) {
      if (!wasStopped()) throw error
    } finally {
      await workers.terminate()
    }
  }

  /**
   * Gives a seed of its own to a part of this round. Text at the end of a seed would do nothing:
   * `createRNG` ignores it in a seed that came from `toSeed`.
   * @param {string} part - What the seed is for
   * @returns {string} The seed
   */
  private derive(part: string): string {
    return createRNG(this.seed).derive(`${this.generation}:${part}`).toSeed()
  }

  private async trainAll(
    workers: Dispatcher,
    generations: number
  ): Promise<EvolutionCheckpoint[]> {
    const { algorithm, hiddenActivation } = this.options
    const trained = await Promise.all(
      Array.from({ length: this.count }, (_, index) =>
        workers.call(
          trainPopulation({
            index,
            generations,
            algorithm,
            hiddenActivation,
            seed: this.derive(`population:${index}`),
            checkpoint: this.last?.populations[index],
          })
        )
      )
    )
    return trained.filter((population) => population !== undefined)
  }

  /**
   * Picks the champion again.
   * @param {Dispatcher} workers - One of them holds the playoff. Some networks take long to build.
   * @param {EvolutionCheckpoint[]} populations - The trained populations
   * @param {number} trained - How many generations they have just trained
   * @returns {Promise<SavedTraining>} What to go on from
   */
  private async choose(
    workers: Dispatcher,
    populations: EvolutionCheckpoint[],
    trained: number
  ): Promise<SavedTraining> {
    const generation = this.generation + trained
    const candidates = populations.map(({ champion }) => ({
      ...champion,
      generation,
    }))
    // The champion from before must be beaten, in the same matches.
    if (this.champion !== undefined) candidates.push(this.champion)

    const place = await workers.call(
      holdPlayoff({
        algorithm: this.options.algorithm,
        candidates,
        seed: this.derive('playoff'),
      })
    )
    const champion = candidates[place]
    if (champion === undefined) {
      throw new Error('No population finished a generation')
    }
    return { seed: this.seed, generation, champion, populations }
  }

  /**
   * Checks what was in storage.
   * @param {unknown} saved - Anything
   * @returns {SavedTraining | string} The training, or why it cannot be used
   */
  private read(saved: unknown): SavedTraining | string {
    const { seed, generation, champion, populations } = (saved ??
      {}) as Partial<SavedTraining>
    if (
      typeof seed !== 'string' ||
      typeof generation !== 'number' ||
      champion == null ||
      !Array.isArray(populations) ||
      populations.length === 0
    ) {
      return 'It is not a training of this version.'
    }
    const { algorithm, hiddenActivation } = this.options
    for (const checkpoint of populations) {
      const { ignoredCheckpoint } = createSession({
        algorithm,
        hiddenActivation,
        seed,
        checkpoint,
      })
      if (ignoredCheckpoint != null) return ignoredCheckpoint.message
    }
    try {
      championExecutor(algorithms[algorithm], champion)
    } catch {
      return 'Its champion is damaged.'
    }
    return { seed, generation, champion, populations }
  }
}
