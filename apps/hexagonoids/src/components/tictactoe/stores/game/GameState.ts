import type { InteractiveGame } from '@heygrady/tictactoe-demo'
import type { StaticExecutor } from '@neat-evolution/executor'
import type { Glicko2 } from 'glicko2'

import type { BoardStore } from '../board/BoardStore.js'
import type { PlayerToken } from '../player/PlayerState.js'
import type { PlayerStore } from '../player/PlayerStore.js'
import type { SettingsStore } from '../settings/SettingsStore.js'

export enum GameStatus {
  /** Game is created but `start` has not been called */
  NotStarted = -1,
  /** Game is in progress; not waiting for player input */
  InProgress = 0,
  /** Waiting for player input */
  Waiting = 1,
  /** Player input received */
  Pending = 2,
  /** Game has ended */
  Ended = 10,
}

export enum EvolutionStatus {
  NotStarted = 'not-started',
  Running = 'running',
  Stopping = 'stopping',
  Stopped = 'stopped',
  Ended = 'ended',
}

/** A Glicko-2 rating */
export interface Rating {
  rating: number
  /** The uncertainty of the rating */
  rd: number
  vol: number
}

export type GameOutcome = 'win' | 'loss' | 'draw'

/**
 * Match record for sliding window Glicko-2 calculation.
 * Stores the player's state before the match and the match result.
 */
export interface MatchRecord {
  gameId: string
  timestamp: number // UNIX timestamp

  // The Anchor: Player state BEFORE this specific match occurred
  playerStateBefore: {
    rating: number
    rd: number // Rating Deviation
    vol: number // Volatility
  }

  // The Result: Who we played and what happened
  matchResult: {
    opponentRating: number
    opponentRD: number
    opponentVol: number
    score: number // 1 (win), 0.5 (draw), 0 (loss)
  }
}

/**
 * A trained opponent, ready to play
 */
export interface GenerationSnapshot {
  /** The generation that it comes from */
  generation: number
  /** The generation that the training had reached */
  trainedTo: number
  glickoData: Rating
  /** Its chance to lose to somebody who takes any free square */
  lossToRandom: number
  executor: StaticExecutor
}

/**
 * The training for one pair of algorithm and activation
 */
export interface TrainingRun {
  /** Trains more generations and saves the result. Also resolves when `stop` ends it early. */
  evolve: (generations: number) => Promise<void>
  stop: () => Promise<void>
}

export interface GameLoop {
  isRunning: () => boolean
  start: () => Promise<void>
  stop: () => Promise<void>
}

export interface GameState {
  $board: BoardStore
  $settings: SettingsStore
  players: PlayerStore[]
  playerIndex: number
  interactiveGame: InteractiveGame
  trainingRun?: TrainingRun

  // Generation tracking - cohesive entities
  committed?: GenerationSnapshot
  pending?: GenerationSnapshot
  opponent?: GenerationSnapshot
  /** The last finished generation of the training that runs now */
  trainingGeneration?: number

  // Glicko-2 rating system
  glicko: Glicko2
  playerGlickoData?: Rating
  matchHistory: MatchRecord[]
  matchCounter: number

  // Match statistics
  winCount: number
  drawCount: number
  lossCount: number

  // Game state
  status: GameStatus
  evolutionStatus: EvolutionStatus
  gameOutcome?: GameOutcome
  loop: GameLoop
  matchAbortController?: AbortController
  evolutionPromise?: Promise<void>
  matchPromise?: Promise<void>
  skipWaiting?: () => void
  isWaitingForEvolution: boolean
  autoPlay: boolean
  humanPlayerToken: PlayerToken
  operationStatus?: 'resetting' | 'switching'
}
