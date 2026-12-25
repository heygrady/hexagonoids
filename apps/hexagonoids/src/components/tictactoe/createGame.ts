import { InteractiveGame } from '@heygrady/tictactoe-demo'

import { GLICKO_MAX_HISTORY } from './constants/glickoSettings.js'
import { resetBoard } from './stores/board/BoardSetters.js'
import { openTraining } from './stores/game/actions/training.js'
import { bindGameActions, type GameActions } from './stores/game/GameActions.js'
import {
  addPlayer,
  bindGameSetters,
  setStatus,
} from './stores/game/GameSetters.js'
import { GameStatus } from './stores/game/GameState.js'
import { createGameStore, type GameStore } from './stores/game/GameStore.js'
import { loadPlayerDataFromStorage } from './stores/game/PlayerPersistence.js'
import { PlayerToken } from './stores/player/PlayerState.js'
import { createPlayerStore } from './stores/player/PlayerStore.js'
import { createSettingsStore } from './stores/settings/SettingsStore.js'

export const createGame = async (
  size: number
): Promise<[$game: GameStore, GameActions]> => {
  // Create settings store and wait for it to load from storage
  const [$settings, settingsLoaded] = createSettingsStore()
  await settingsLoaded

  // Load persisted player data from IndexedDB
  const playerData = await loadPlayerDataFromStorage()

  const interactiveGame = new InteractiveGame()
  const $game = createGameStore(size, interactiveGame, $settings)
  const actions = bindGameActions($game)
  const gameSetters = bindGameSetters($game)

  // Restore persisted player data if available
  if (playerData != null) {
    gameSetters.setPlayerGlickoData(playerData.playerGlickoData)
    // Ensure match history doesn't exceed GLICKO_MAX_HISTORY
    const trimmedHistory =
      playerData.matchHistory.length > GLICKO_MAX_HISTORY
        ? playerData.matchHistory.slice(-GLICKO_MAX_HISTORY)
        : playerData.matchHistory
    $game.setKey('matchHistory', trimmedHistory)
    $game.setKey('matchCounter', playerData.matchCounter)
  }

  // Go on from the saved training, if there is one
  await openTraining($game)

  addPlayer($game, createPlayerStore(PlayerToken.X))
  addPlayer($game, createPlayerStore(PlayerToken.O))

  // Initialize human player token (AI goes first by default, so human is -1 = O)
  const humanPlayer = interactiveGame.getHumanPlayerToken()
  gameSetters.setHumanPlayerToken(
    humanPlayer === 1 ? PlayerToken.X : PlayerToken.O
  )

  // Register callbacks directly on InteractiveGame
  interactiveGame.onBoardChanged((board) => {
    actions.update(board)
  })

  interactiveGame.onMovePlayed(() => {
    setStatus($game, GameStatus.InProgress)
  })

  interactiveGame.onStatusChanged((boardStatus) => {
    if (boardStatus.player1Wins) {
      gameSetters.setWinCount($game.get().winCount + 1)
    } else if (boardStatus.player2Wins) {
      gameSetters.setLossCount($game.get().lossCount + 1)
    } else if (boardStatus.gameOver) {
      gameSetters.setDrawCount($game.get().drawCount + 1)
    }
    resetBoard($game.get().$board)
    setStatus($game, GameStatus.InProgress)
  })

  return [$game, actions]
}
