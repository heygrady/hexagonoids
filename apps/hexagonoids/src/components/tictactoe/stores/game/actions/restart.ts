import { setStatus } from '../GameSetters.js'
import { EvolutionStatus, GameStatus } from '../GameState.js'
import type { GameStore } from '../GameStore.js'
import { clearPopulationFromStorage } from '../PopulationPersistence.js'

import { bindGameSetters, playerToToken, stopMatch } from './shared.js'
import { start } from './start.js'
import { openTraining, stopBackgroundEvolution } from './training.js'

/**
 * Starts again with the current settings. The player's rating and match history stay.
 * @param {GameStore} $game - The game store
 * @param {object} [options] - How to start again
 * @param {boolean} [options.clearSaved] - Delete the saved training of these settings first
 */
export const restart = async (
  $game: GameStore,
  { clearSaved = false }: { clearSaved?: boolean } = {}
) => {
  const gameSetters = bindGameSetters($game)
  const { $settings, interactiveGame } = $game.get()

  // 1. Signal the game loop to stop
  gameSetters.setEvolutionStatus(EvolutionStatus.Ended)

  // 2. Stop the training. It saves its progress under the settings that it started with.
  await stopBackgroundEvolution($game)

  // 3. Stop current match if in progress
  await stopMatch($game)

  // 4. Reset starting player to AI first
  interactiveGame.resetStartingPlayer()
  gameSetters.setHumanPlayerToken(
    playerToToken(interactiveGame.getHumanPlayerToken())
  )

  // 5. Set up the training for the current settings
  if (clearSaved) {
    const { algorithm, activation } = $settings.get().committed
    await clearPopulationFromStorage(algorithm, activation)
  }
  await openTraining($game)

  // 6. Reset match statistics and flags
  gameSetters.setWinCount(0)
  gameSetters.setLossCount(0)
  gameSetters.setDrawCount(0)
  gameSetters.setIsWaitingForEvolution(false)
  gameSetters.setAutoPlay(false)

  // 7. Restart the game with fresh state
  setStatus($game, GameStatus.NotStarted)
  gameSetters.setEvolutionStatus(EvolutionStatus.NotStarted)
  await start($game)
}
