import type { RNG } from '@neat-evolution/utils'

import {
  bringInOpponent,
  canShoot,
  returnLostOpponents,
} from './arena/arenaGame.js'
import { beginRound } from './arena/rounds.js'
import { expireBullets } from './bullet/bulletActions.js'
import { detectCollisions, handleCollisions } from './collision/index.js'
import { BULLET_LIFETIME, RADIUS } from './constants.js'
import { advanceGameTime } from './gameTime.js'
import type { EngineHooks } from './hooks.js'
import { accelerateShip } from './physics/accelerateShip.js'
import { moveBullet } from './physics/moveBullet.js'
import { moveRock } from './physics/moveRock.js'
import { moveShip } from './physics/moveShip.js'
import { turnShip } from './physics/turnShip.js'
import { isOpponent } from './player/isOpponent.js'
import { canRegenerate, regeneratePlayer } from './player/playerActions.js'
import { supplyRocks } from './rock/rockSupply.js'
import { fireBullet } from './ship/shipActions.js'
import type { GameState, PlayerInputs } from './types.js'

/** The step that turning was tuned at, by hand, at 60 frames a second. */
const TUNED_STEP_MS = 1000 / 60

/**
 * Where in the easing of a turn to read its strength for this step.
 *
 * A turn starts slowly, so a short press turns the ship by an amount that depends on where in the step the
 * strength is read. Read in the middle of the step, that amount is the same at every frame rate. The game
 * was tuned with the strength read at the start of a 60th of a second. So this reads it half of such a
 * step late, and every frame rate feels as 60 does.
 */
const turnEasingAt = (heldMs: number, dtMs: number): number =>
  heldMs + (dtMs - TUNED_STEP_MS) / 2

/**
 * Apply player inputs to their ships.
 * Tracks per-player input hold timestamps to compute easing durations,
 * matching the app's behavior where turn/thrust ramp up over time.
 */
function applyInputs(
  state: GameState,
  inputs: PlayerInputs,
  dtMs: number,
  rng: RNG
): void {
  const now = state.now
  const useFastThrust = state.useFastThrust
  for (const playerId in inputs) {
    const input = inputs[playerId]
    if (input == null) continue
    const player = state.players.get(playerId)
    if (player == null || !player.alive || player.shipId == null) continue
    // It waits for the next round.
    if (state.nextRoundAt !== null && !isOpponent(player)) continue
    const ship = state.ships.get(player.shipId)
    if (ship == null) continue

    // Track left input hold
    if (input.left && player.leftPressedAt == null) {
      player.leftPressedAt = now
    } else if (!input.left) {
      player.leftPressedAt = null
    }

    // Track right input hold
    if (input.right && player.rightPressedAt == null) {
      player.rightPressedAt = now
    } else if (!input.right) {
      player.rightPressedAt = null
    }

    // Track thrust input hold
    if (input.thrust && player.thrustPressedAt == null) {
      player.thrustPressedAt = now
    } else if (!input.thrust) {
      player.thrustPressedAt = null
    }

    if (input.left) {
      const leftDuration = now - player.leftPressedAt!
      turnShip(ship, -1, dtMs, turnEasingAt(leftDuration, dtMs))
    }
    if (input.right) {
      const rightDuration = now - player.rightPressedAt!
      turnShip(ship, 1, dtMs, turnEasingAt(rightDuration, dtMs))
    }
    const thrustDuration = input.thrust ? now - player.thrustPressedAt! : 0
    accelerateShip(ship, input.thrust, dtMs, thrustDuration, useFastThrust)
    if (input.fire && canShoot(state, player, ship)) {
      fireBullet(state, ship, rng)
    }
  }
}

/**
 * Move all active entities by integrating their angular velocities.
 */
function moveEntities(state: GameState, dtMs: number): void {
  for (const ship of state.ships.values()) {
    moveShip(ship, dtMs, RADIUS, state.useFastThrust)
  }
  for (const rock of state.rocks.values()) {
    moveRock(rock, dtMs, RADIUS, state.useFastThrust)
  }
  for (const bullet of state.bullets.values()) {
    moveBullet(bullet, dtMs, RADIUS, state.useFastThrust)
  }
}

/**
 * Advance the game simulation by one tick.
 *
 * Step order:
 * 1. Advance game time
 * 2. Apply player inputs (turn, thrust, fire)
 * 3. Move all entities
 * 4. Expire bullets past max lifetime
 * 5. Detect collisions
 * 6. Handle collisions (split rocks, kill players, score points)
 * 7. Regenerate dead players, when they have waited and a ship is left
 * 8. Bring in rocks, and opponents that have wandered off
 * 9. Game over — endedAt set by killPlayer; onGameOver hook fired by handleCollisions
 *
 * In the arena everything goes on after that, except points and lives: see `arena/rounds.ts`.
 */
/**
 * @param dtMs - Time delta in milliseconds
 */
export function step(
  state: GameState,
  inputs: PlayerInputs,
  dtMs: number,
  rng: RNG,
  hooks?: EngineHooks
): void {
  // The world of the arena goes on after a round, and after the last one.
  const gameOver = state.endedAt != null && state.mode !== 'arena'

  // 1. Advance game time
  advanceGameTime(state, dtMs)
  beginRound(state)

  // 2. Apply inputs
  if (!gameOver) {
    applyInputs(state, inputs, dtMs, rng)
  }

  // 3. Move entities
  moveEntities(state, dtMs)

  // 4. Expire bullets
  expireBullets(state)

  // 5–6. Detect and handle collisions
  if (!gameOver) {
    handleCollisions(state, detectCollisions(state), rng, hooks)
  }

  // 7. Regenerate players
  if (!gameOver) {
    for (const player of state.players.values()) {
      if (!player.alive && canRegenerate(state, player.id)) {
        if (isOpponent(player)) {
          bringInOpponent(state, player, rng, hooks?.isRockOnScreen)
        } else {
          const pos = hooks?.getRegenerationPosition?.(player.id)
          regeneratePlayer(state, player.id, rng, pos)
        }
        if (player.alive) hooks?.onPlayerRegenerated?.(player.id)
      }
    }
  }

  // 8. Bring in rocks, and opponents that have wandered off
  if (!gameOver) {
    returnLostOpponents(state, rng, hooks?.isRockOnScreen)
    supplyRocks(state, rng, hooks?.isRockOnScreen)
  }
}

/**
 * Let the shots that are still in the air land, and score what they hit.
 *
 * In the game the score is final when the last ship is gone, so `step` stops counting hits. Training calls
 * this after the last crash: a good shot should not count for less because the pilot crashed before it hit.
 */
export function landShots(
  state: GameState,
  dtMs: number,
  rng: RNG,
  hooks?: EngineHooks
): void {
  for (
    let ms = 0;
    ms <= BULLET_LIFETIME && state.bullets.size > 0;
    ms += dtMs
  ) {
    advanceGameTime(state, dtMs)
    moveEntities(state, dtMs)
    expireBullets(state)
    const hits = detectCollisions(state).filter(
      (pair) => pair.type === 'bullet-rock'
    )
    handleCollisions(state, hits, rng, hooks)
  }
}
