import type { RNG } from '@neat-evolution/utils'
import {
  ARENA_RETURN_PERIOD,
  FIRE_COOLDOWN,
  PLAYER_STARTING_LIVES,
  SHIP_REGENERATION_WAIT_PERIOD,
} from '../constants.js'
import { defaultPlayerState } from '../defaults.js'
import { elapsed } from '../gameTime.js'
import { randomUnitPoint, type SpatialPoint } from '../maths/points.js'
import { destroyShip, spawnShip } from '../ship/shipActions.js'
import type { GameState, PlayerState } from '../types.js'

import { endRound } from '../arena/rounds.js'
import { isOpponent } from './isOpponent.js'
import { decrementLives, incrementScore } from './playerSetters.js'

/**
 * Start a new game for a player.
 * Creates the player, sets initial state, and spawns a ship.
 * No-ops if the player already exists.
 */
export function startPlayer(game: GameState, playerId: string, rng: RNG): void {
  if (game.players.has(playerId)) return

  const id = playerId
  const player: PlayerState = {
    ...defaultPlayerState,
    id,
    from: game.world.id,
    alive: true,
    lives: PLAYER_STARTING_LIVES,
    burst: 1,
    burstShots: 0,
    fireWait: FIRE_COOLDOWN,
    burstFuel: 'both',
    score: 0,
    roundPoints: 0,
    startedAt: game.now,
  }
  game.players.set(id, player)

  // Spawn a ship at a random position
  const ship = spawnShip(game, playerId, randomUnitPoint(rng), rng)
  player.shipId = ship.id
}

/** Take everything out of a game and start one player. `startArena` and `startOverseer` begin with this. */
export function restartGame(game: GameState, playerId: string, rng: RNG): void {
  // Clear all entities
  game.ships.clear()
  game.rocks.clear()
  game.bullets.clear()
  game.players.clear()

  // Reset game-level state
  game.endedAt = null
  game.rounds = []
  game.nextRoundAt = null
  game.startedAt = game.now
  game.roundStartedAt = game.now

  // Start a fresh player
  startPlayer(game, playerId, rng)
}

/** An opponent never runs out of lives. After its last ship it starts again, with no points and all of its lives. */
function takeLife(opponent: PlayerState, spareLives: number): void {
  if (decrementLives(opponent)) return
  opponent.score = 0
  opponent.lives = spareLives
}

/**
 * Handle player death (set alive=false, diedAt, clear shipId).
 *
 * A person pays with a life when the next ship comes, in `regeneratePlayer`. Without any left, the round is over.
 * An opponent pays here, so that its points are gone at the moment that its last ship is.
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

  // Between two rounds, points and lives stay as they are.
  if (game.endedAt !== null) return
  if (isOpponent(player)) takeLife(player, Math.max(0, game.opponentLives - 1))
  else if (player.lives <= 0) endRound(game)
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
  player.burst = 1
  player.burstShots = 0
  player.fireWait = FIRE_COOLDOWN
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
  player.roundPoints += points
}

/** Whether it is time for a new ship. */
export function canRegenerate(game: GameState, playerId: string): boolean {
  const player = game.players.get(playerId)
  if (player == null || player.alive) return false
  if (isOpponent(player)) {
    return elapsed(game, player.diedAt) >= ARENA_RETURN_PERIOD
  }
  return (
    player.lives > 0 &&
    elapsed(game, player.diedAt) >= SHIP_REGENERATION_WAIT_PERIOD
  )
}
