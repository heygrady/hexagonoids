import { setStatus } from '../GameSetters.js'
import { EvolutionStatus, GameStatus } from '../GameState.js'
import type { GameStore } from '../GameStore.js'

import {
  bindGameSetters,
  getOpponent,
  playMatch,
  waitForEvolutionOrSkip,
  waitForRunningStatus,
} from './shared.js'
import { commitPending, startBackgroundEvolution } from './training.js'

export const start = async ($game: GameStore) => {
  const gameSetters = bindGameSetters($game)
  const interactiveGame = $game.get().interactiveGame

  // Prevent starting if already running
  if ($game.get().status !== GameStatus.NotStarted) {
    return
  }

  setStatus($game, GameStatus.InProgress)
  gameSetters.setEvolutionStatus(EvolutionStatus.Running)

  if ($game.get().committed == null) {
    // The best of the first generation is the first opponent
    startBackgroundEvolution($game, 1)
    await $game.get().evolutionPromise
    commitPending($game)
  }

  const gameLoop = async () => {
    while ($game.get().evolutionStatus !== EvolutionStatus.Ended) {
      // 1. Pause Check
      if ($game.get().evolutionStatus !== EvolutionStatus.Running) {
        await waitForRunningStatus($game)
      }

      if ($game.get().evolutionStatus === EvolutionStatus.Ended) break

      // 2. Update AI from opponent snapshot
      const opponent = getOpponent($game)
      if (opponent == null) {
        throw new Error('No opponent available for the match')
      }
      gameSetters.setOpponent({ ...opponent })
      interactiveGame.setAIExecutor(opponent.executor)

      // 3. Trigger Evolution (Background)
      // Only start if not already running (e.g. from previous continuous loop)
      if ($game.get().evolutionPromise === undefined) {
        const { generationsPerMatch } = $game.get().$settings.get().committed
        startBackgroundEvolution($game, generationsPerMatch)
      }

      // 4. Play Match (2 Games)
      await playMatch($game)

      if ($game.get().evolutionStatus === EvolutionStatus.Ended) break

      // 5. Sync Point
      // Wait for either evolution to finish OR user to click "Play Now"
      const evolutionPromise = $game.get().evolutionPromise
      const pending = $game.get().pending
      const autoPlay = $game.get().autoPlay

      // Show overlay/wait if either evolution is running OR evolution finished but not synced
      if (
        (evolutionPromise !== undefined || pending !== undefined) &&
        !autoPlay
      ) {
        await waitForEvolutionOrSkip($game)
      }

      // Apply pending generation update if ready
      // This updates the "Training Center" stats after the match/wait is done
      // The opponent for the next match will be determined by getOpponent() at the start of the next iteration
      commitPending($game)

      // Loop immediately. Evolution continues in background if not finished.
    }
  }

  // Do not await gameLoop, let it run in the background
  void gameLoop()
}
