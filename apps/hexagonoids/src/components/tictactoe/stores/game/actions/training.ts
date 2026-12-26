import { Training } from '@heygrady/tictactoe-demo'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import type { StaticExecutor } from '@neat-evolution/executor'

import { rateOpponent } from '../../../rateOpponent.js'
import { bindGameSetters } from '../GameSetters.js'
import type { GenerationSnapshot } from '../GameState.js'
import type { GameStore } from '../GameStore.js'
import {
  loadPopulationFromStorage,
  pruneOldPopulations,
  savePopulationToStorage,
} from '../PopulationPersistence.js'

/** The first opponent, before any training. It likes no square best, so it takes any free one. */
const untrained: StaticExecutor = {
  forward: () => new Array(9).fill(Number.NaN),
  forwardBatch: (batch) => batch.map(untrained.forward),
}

/**
 * Sets up the training for the chosen algorithm and activation. It goes on from the saved training
 * of that pair. Without one, or with one that this version cannot read, it starts fresh.
 * @param {GameStore} $game - The game store
 */
export const openTraining = async ($game: GameStore) => {
  const gameSetters = bindGameSetters($game)
  const { algorithm, activation } = $game.get().$settings.get().committed

  const training = new Training({
    algorithm,
    hiddenActivation: activation,
    saved: await loadPopulationFromStorage(algorithm, activation),
    createWorker: () =>
      new Worker(new URL('../../../train.worker.ts', import.meta.url), {
        type: 'module',
      }),
    onGeneration: gameSetters.setTrainingGeneration,
  })
  if (training.ignored !== undefined) {
    console.warn(`The saved opponent is not used. ${training.ignored}`)
  }

  const takeSnapshot = (): GenerationSnapshot => {
    const { champion, generation } = training
    const executor =
      champion === undefined
        ? untrained
        : championExecutor(algorithms[algorithm], champion)
    const { rating, lossToRandom } = rateOpponent(executor)
    return {
      generation: champion?.generation ?? 0,
      trainedTo: generation,
      glickoData: rating,
      lossToRandom,
      executor,
    }
  }

  gameSetters.setTrainingGeneration(undefined)
  gameSetters.setPending(undefined)
  gameSetters.setOpponent(undefined)
  gameSetters.setCommitted(takeSnapshot())

  gameSetters.setTrainingRun({
    evolve: async (generations) => {
      await training.evolve(generations)
      gameSetters.setTrainingGeneration(undefined)
      const { saved } = training
      if (saved === undefined) return
      gameSetters.setPending(takeSnapshot())
      await savePopulationToStorage(algorithm, activation, saved)
      await pruneOldPopulations(5)
    },
    stop: () => training.stop(),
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
