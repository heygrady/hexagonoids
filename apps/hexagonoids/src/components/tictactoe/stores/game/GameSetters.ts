import type { OmitFirstArg } from '../../../../types/nanostores.js'

import { resetBoard } from '../board/BoardSetters.js'
import type { PlayerToken } from '../player/PlayerState.js'
import type { PlayerStore } from '../player/PlayerStore.js'

import type {
  EvolutionStatus,
  GameLoop,
  GameOutcome,
  GameStatus,
  GenerationSnapshot,
} from './GameState.js'
import type { GameStore } from './GameStore.js'

export interface GameSetters {
  resetGame: OmitFirstArg<typeof resetGame>
  addPlayer: OmitFirstArg<typeof addPlayer>
  removePlayer: OmitFirstArg<typeof removePlayer>
  setPlayerIndex: OmitFirstArg<typeof setPlayerIndex>

  // Generation entity setters
  setCommitted: OmitFirstArg<typeof setCommitted>
  setTraining: OmitFirstArg<typeof setTraining>
  setPending: OmitFirstArg<typeof setPending>
  setOpponent: OmitFirstArg<typeof setOpponent>
  setBest: OmitFirstArg<typeof setBest>

  // Glicko rating setters
  setLatestGlickoData: OmitFirstArg<typeof setLatestGlickoData>
  setPlayerGlickoData: OmitFirstArg<typeof setPlayerGlickoData>

  // Match statistics
  setWinCount: OmitFirstArg<typeof setWinCount>
  setDrawCount: OmitFirstArg<typeof setDrawCount>
  setLossCount: OmitFirstArg<typeof setLossCount>

  // Game state
  setStatus: OmitFirstArg<typeof setStatus>
  setEvolutionStatus: OmitFirstArg<typeof setEvolutionStatus>
  setGameOutcome: OmitFirstArg<typeof setGameOutcome>
  setLoop: OmitFirstArg<typeof setLoop>
  setAbortController: OmitFirstArg<typeof setAbortController>
  setMatchAbortController: OmitFirstArg<typeof setMatchAbortController>
  setEvolutionPromise: OmitFirstArg<typeof setEvolutionPromise>
  setMatchPromise: OmitFirstArg<typeof setMatchPromise>
  setSkipWaiting: OmitFirstArg<typeof setSkipWaiting>
  setIsWaitingForEvolution: OmitFirstArg<typeof setIsWaitingForEvolution>
  setAutoPlay: OmitFirstArg<typeof setAutoPlay>
  setHumanPlayerToken: OmitFirstArg<typeof setHumanPlayerToken>
  setOperationStatus: OmitFirstArg<typeof setOperationStatus>
}

export const bindGameSetters = ($game: GameStore): GameSetters => ({
  resetGame: resetGame.bind(null, $game),
  addPlayer: addPlayer.bind(null, $game),
  removePlayer: removePlayer.bind(null, $game),
  setPlayerIndex: setPlayerIndex.bind(null, $game),

  // Generation entity setters
  setCommitted: setCommitted.bind(null, $game),
  setTraining: setTraining.bind(null, $game),
  setPending: setPending.bind(null, $game),
  setOpponent: setOpponent.bind(null, $game),
  setBest: setBest.bind(null, $game),

  // Glicko rating setters
  setLatestGlickoData: setLatestGlickoData.bind(null, $game),
  setPlayerGlickoData: setPlayerGlickoData.bind(null, $game),

  // Match statistics
  setWinCount: setWinCount.bind(null, $game),
  setDrawCount: setDrawCount.bind(null, $game),
  setLossCount: setLossCount.bind(null, $game),

  // Game state
  setStatus: setStatus.bind(null, $game),
  setEvolutionStatus: setEvolutionStatus.bind(null, $game),
  setGameOutcome: setGameOutcome.bind(null, $game),
  setLoop: setLoop.bind(null, $game),
  setAbortController: setAbortController.bind(null, $game),
  setMatchAbortController: setMatchAbortController.bind(null, $game),
  setEvolutionPromise: setEvolutionPromise.bind(null, $game),
  setMatchPromise: setMatchPromise.bind(null, $game),
  setSkipWaiting: setSkipWaiting.bind(null, $game),
  setIsWaitingForEvolution: setIsWaitingForEvolution.bind(null, $game),
  setAutoPlay: setAutoPlay.bind(null, $game),
  setHumanPlayerToken: setHumanPlayerToken.bind(null, $game),
  setOperationStatus: setOperationStatus.bind(null, $game),
})

export const resetGame = ($game: GameStore) => {
  const $board = $game.get().$board
  resetBoard($board)
  $game.setKey('players', [])
}

export const addPlayer = ($game: GameStore, $player: PlayerStore) => {
  const players = $game.get().players
  if (players.length >= 2) {
    throw new Error('Maximum number of players reached')
  }
  const token = $player.get().token
  for (const $p of players) {
    if (token === $p.get().token) {
      throw new Error(`Player with token ${token} already in use`)
    }
  }
  $game.setKey('players', [...players, $player])
}

export const removePlayer = ($game: GameStore, $player: PlayerStore) => {
  const players = $game.get().players.filter((p) => p !== $player)
  $game.setKey('players', players)
}

export const setPlayerIndex = ($game: GameStore, index: number) => {
  $game.setKey('playerIndex', index)
}

// Generation entity setters
export const setCommitted = (
  $game: GameStore,
  snapshot: GenerationSnapshot | undefined
) => {
  $game.setKey('committed', snapshot)
}

export const setTraining = (
  $game: GameStore,
  snapshot: GenerationSnapshot | undefined
) => {
  $game.setKey('training', snapshot)
}

export const setPending = (
  $game: GameStore,
  snapshot: GenerationSnapshot | undefined
) => {
  $game.setKey('pending', snapshot)
}

export const setOpponent = (
  $game: GameStore,
  snapshot: GenerationSnapshot | undefined
) => {
  $game.setKey('opponent', snapshot)
}

export const setBest = (
  $game: GameStore,
  snapshot: GenerationSnapshot | undefined
) => {
  $game.setKey('best', snapshot)
}

export const setLatestGlickoData = (
  $game: GameStore,
  data:
    | {
        rating: number
        rd: number
        vol: number
        fitness: number
      }
    | undefined
) => {
  $game.setKey('latestGlickoData', data)
}

export const setPlayerGlickoData = (
  $game: GameStore,
  data:
    | {
        rating: number
        rd: number
        vol: number
      }
    | undefined
) => {
  $game.setKey('playerGlickoData', data)
}

// Match statistics
export const setWinCount = ($game: GameStore, count: number) => {
  $game.setKey('winCount', count)
}

export const setDrawCount = ($game: GameStore, count: number) => {
  $game.setKey('drawCount', count)
}

export const setLossCount = ($game: GameStore, count: number) => {
  $game.setKey('lossCount', count)
}

// Game state
export const setStatus = ($game: GameStore, status: GameStatus) => {
  $game.setKey('status', status)
}

export const setEvolutionStatus = (
  $game: GameStore,
  status: EvolutionStatus
) => {
  $game.setKey('evolutionStatus', status)
}

export const setEvolutionPromise = (
  $game: GameStore,
  promise: Promise<any> | undefined
) => {
  $game.setKey('evolutionPromise', promise)
}

export const setMatchPromise = (
  $game: GameStore,
  promise: Promise<void> | undefined
) => {
  $game.setKey('matchPromise', promise)
}

export const setGameOutcome = (
  $game: GameStore,
  outcome: GameOutcome | undefined
) => {
  $game.setKey('gameOutcome', outcome)
}

export const setLoop = ($game: GameStore, loop: GameLoop) => {
  $game.setKey('loop', loop)
}

export const setAbortController = (
  $game: GameStore,
  controller: AbortController | undefined
) => {
  $game.setKey('abortController', controller)
}

export const setMatchAbortController = (
  $game: GameStore,
  controller: AbortController | undefined
) => {
  $game.setKey('matchAbortController', controller)
}

export const setSkipWaiting = (
  $game: GameStore,
  skip: (() => void) | undefined
) => {
  $game.setKey('skipWaiting', skip)
}

export const setIsWaitingForEvolution = (
  $game: GameStore,
  isWaiting: boolean
) => {
  $game.setKey('isWaitingForEvolution', isWaiting)
}

export const setAutoPlay = ($game: GameStore, autoPlay: boolean) => {
  $game.setKey('autoPlay', autoPlay)
}

export const setHumanPlayerToken = ($game: GameStore, token: PlayerToken) => {
  $game.setKey('humanPlayerToken', token)
}

export const setOperationStatus = (
  $game: GameStore,
  status: 'resetting' | 'switching' | undefined
) => {
  $game.setKey('operationStatus', status)
}
