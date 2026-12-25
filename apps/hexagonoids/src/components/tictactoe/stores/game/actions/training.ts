import { createTraining, type Rating } from '@heygrady/tictactoe-demo'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { bindGameSetters } from '../GameSetters.js'
import type { GenerationSnapshot } from '../GameState.js'
import type { GameStore } from '../GameStore.js'
import {
  loadPopulationFromStorage,
  pruneOldPopulations,
  savePopulationToStorage,
} from '../PopulationPersistence.js'

/**
 * Sets up the training for the chosen algorithm and activation. It goes on from the saved training
 * of that pair. Without one, or with one that this version cannot read, it starts fresh.
 * @param {GameStore} $game - The game store
 */
export const openTraining = async ($game: GameStore) => {
  const gameSetters = bindGameSetters($game)
  const { algorithm, activation } = $game.get().$settings.get().committed
  const { checkpoint, ratings } = await loadPopulationFromStorage(
    algorithm,
    activation
  )

  const toSnapshot = (
    champion: Champion,
    glickoData?: Rating
  ): GenerationSnapshot => ({
    generation: champion.generation,
    fitness: champion.fitness,
    glickoData,
    executor: championExecutor(algorithms[algorithm], champion),
  })

  const session = createTraining({
    algorithm,
    hiddenActivation: activation,
    checkpoint,
    createWorker: () =>
      new Worker(new URL('../../../train.worker.ts', import.meta.url), {
        type: 'module',
      }),
    onGeneration: ({ number, champion, best }, rating) => {
      const snapshot = toSnapshot(champion, rating)
      gameSetters.setTraining(snapshot)
      if (best.generation === number) gameSetters.setBest(snapshot)
    },
  })
  if (session.ignoredCheckpoint != null) {
    console.warn(
      `The saved opponent is not used. ${session.ignoredCheckpoint.message}`
    )
  }

  const restored = session.checkpoint
  gameSetters.setTraining(undefined)
  gameSetters.setPending(undefined)
  gameSetters.setOpponent(undefined)
  gameSetters.setCommitted(
    restored && toSnapshot(restored.champion, ratings?.champion)
  )
  gameSetters.setBest(restored && toSnapshot(restored.best, ratings?.best))

  gameSetters.setTrainingRun({
    evolve: async (generations) => {
      await session.evolve({ generations })
      const { training, best } = $game.get()
      if (training == null || session.checkpoint == null) return

      gameSetters.setPending(training)
      gameSetters.setTraining(undefined)
      await savePopulationToStorage(algorithm, activation, {
        checkpoint: session.checkpoint,
        ratings: { champion: training.glickoData, best: best?.glickoData },
      })
      await pruneOldPopulations(5)
    },
    stop: () => session.stop(),
  })
}

/**
 * Trains in the background. The new opponent waits in `pending`.
 * @param {GameStore} $game - The game store
 * @param {number} generations - How many generations to train
 */
export const startBackgroundEvolution = (
  $game: GameStore,
  generations: number
) => {
  const gameSetters = bindGameSetters($game)
  const promise = (async () => {
    try {
      await $game.get().trainingRun?.evolve(generations)
    } catch (error) {
      console.error('[GameActions] Evolution error:', error)
    } finally {
      // The game waits for the next training again.
      gameSetters.setAutoPlay(false)
      gameSetters.setEvolutionPromise(undefined)
    }
  })()
  gameSetters.setEvolutionPromise(promise)
}

/**
 * Stops the training and waits until its workers are closed and its progress is saved.
 * @param {GameStore} $game - The game store
 */
export const stopBackgroundEvolution = async ($game: GameStore) => {
  const { evolutionPromise, skipWaiting, trainingRun } = $game.get()
  // The game loop may be waiting for the training.
  skipWaiting?.()
  await trainingRun?.stop()
  await evolutionPromise
}

/**
 * Makes the opponent that finished training the next one to play.
 * @param {GameStore} $game - The game store
 */
export const commitPending = ($game: GameStore) => {
  const { pending } = $game.get()
  if (pending == null) return
  const gameSetters = bindGameSetters($game)
  gameSetters.setCommitted(pending)
  gameSetters.setPending(undefined)
}
