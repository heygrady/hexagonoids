import type { RNG } from '@neat-evolution/utils'
import type { SpatialPoint } from '../../spatial-index/index.js'
import {
  ARENA_RETURN_PERIOD,
  PLAYER_STARTING_LIVES,
  SHIP_REGENERATION_WAIT_PERIOD,
} from '../constants.js'
import { defaultPlayerState } from '../defaults.js'
import { elapsed } from '../gameTime.js'
import { destroyShip, spawnShip } from '../ship/shipActions.js'
import type { GameState } from '../types.js'

import { isOpponent } from './isOpponent.js'
import { decrementLives, incrementScore } from './playerSetters.js'

function randomUnitPoint(rng: RNG): SpatialPoint {
  const y = rng.gen() * 2 - 1
  const theta = rng.gen() * Math.PI * 2
  const radial = Math.sqrt(Math.max(0, 1 - y * y))
  return {
    x: radial * Math.cos(theta),
    y,
    z: radial * Math.sin(theta),
  }
}

/**
 * Start a new game for a player.
 * Creates the player, sets initial state, and spawns a ship.
 * No-ops if the player already exists.
 */
export function startPlayer(game: GameState, playerId: string, rng: RNG): void {
  if (game.players.has(playerId)) return

  const id = playerId
  const player = {
    ...defaultPlayerState,
    id,
    alive: true,
    lives: PLAYER_STARTING_LIVES,
    score: 0,
    startedAt: game.now,
  }
  game.players.set(id, player)

  // Spawn a ship at a random position
  const ship = spawnShip(game, playerId, randomUnitPoint(rng), rng)
  player.shipId = ship.id
}

/**
 * Reset all game state and start a fresh game for a player.
 * Clears all entities and creates a new player.
 * Use this for game restarts so the engine owns lifecycle cleanup.
 */
export function restartGame(game: GameState, playerId: string, rng: RNG): void {
  // Clear all entities
  game.ships.clear()
  game.rocks.clear()
  game.bullets.clear()
  game.players.clear()

  // Reset game-level state
  game.mode = 'single'
  game.endedAt = null
  game.startedAt = game.now

  // Start a fresh player
  startPlayer(game, playerId, rng)
}

/**
 * Handle player death (set alive=false, diedAt, clear shipId).
 * Lives are decremented by regeneratePlayer, not here — killPlayer only marks
 * the death event. Game-over fires when lives reach 0 before regeneration.
 */
export function killPlayer(game: GameState, playerId: string): void {
  const player = game.players.get(playerId)
  if (player == null) return

  player.alive = false
  player.diedAt = game.now
  player.leftPressedAt = null
  player.rightPressedAt = null
  player.thrustPressedAt = null

  // Destroy the ship
  if (player.shipId != null) {
    destroyShip(game, player.shipId)
    player.shipId = null
  }

  // If no lives left, game over
  if (player.lives <= 0) {
    game.endedAt = game.now
  }
}

/**
 * Regenerate player after death (decrement lives, spawn new ship).
 * Should be called after SHIP_REGENERATION_WAIT_PERIOD has elapsed.
 * No-ops if the player is already alive.
 */
export function regeneratePlayer(
  game: GameState,
  playerId: string,
  rng: RNG,
  spawnPoint?: SpatialPoint
): void {
  const player = game.players.get(playerId)
  if (player == null) return
  if (player.alive) return
  if (player.lives <= 0) return

  player.alive = true
  player.regeneratedAt = game.now
  decrementLives(player)

  // Spawn at provided position, or fall back to random
  const ship = spawnShip(
    game,
    playerId,
    spawnPoint ?? randomUnitPoint(rng),
    rng
  )
  player.shipId = ship.id
}

/**
 * Award score to a player.
 */
export function scorePlayer(
  game: GameState,
  playerId: string,
  points: number
): void {
  const player = game.players.get(playerId)
  if (player == null) return
  incrementScore(player, points)
}

/**
 * Check if player can regenerate (enough time has passed since death).
 */
export function canRegenerate(game: GameState, playerId: string): boolean {
  const player = game.players.get(playerId)
  if (player == null) return false
  if (player.alive) return false
  if (player.lives <= 0) return false
  const wait = isOpponent(player)
    ? ARENA_RETURN_PERIOD
    : SHIP_REGENERATION_WAIT_PERIOD
  return elapsed(game, player.diedAt) >= wait
}
