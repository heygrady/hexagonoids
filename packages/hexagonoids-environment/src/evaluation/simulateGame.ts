import {
  createGame,
  type EngineHooks,
  PLAYER_STARTING_LIVES,
  type PlayerInputs,
  RADIUS,
  startPlayer,
} from '@heygrady/hexagonoids-engine'

import type { AgentContext, AgentFn, StaticExecutor } from '../agents/types.js'

export interface SimulationConfig {
  /** The game stops after this many steps, if a ship still flies then. */
  maxTicks: number
  /** Length of a step in milliseconds. */
  dtMs: number
  useFastThrust: boolean
  /** How many ships follow the first one. With 0 the game ends at the first crash. */
  spareShips: number
}

/** A whole game, or ten minutes of it: a good pilot can fly for longer. */
export const DEFAULT_SIMULATION: SimulationConfig = {
  maxTicks: 18_000,
  dtMs: 33,
  useFastThrust: true,
  spareShips: PLAYER_STARTING_LIVES,
}

/** What a pilot did in one game. */
export interface GameMetrics {
  /** Points. */
  score: number
  deaths: number
  shotsFired: number
  /** Shots that hit a rock. */
  shotsHit: number
  /** How far the ships flew, in world units. */
  distanceTraveled: number
  /** Milliseconds until the last crash, or until time ran out. */
  timeAlive: number
  elapsedTicks: number
  /** Steps in which a ship was flying. */
  aliveFrames: number
  /** Steps of those in which the button was down. */
  thrustFrames: number
  fireFrames: number
  leftFrames: number
  rightFrames: number
}

const PLAYER_ID = 'player-1'

/** Lets an agent play one game without drawing it. The same seed gives the same game. */
export function simulateGame(
  agent: AgentFn,
  config: Partial<SimulationConfig>,
  seed: string,
  executor?: StaticExecutor
): GameMetrics {
  const { maxTicks, dtMs, useFastThrust, spareShips } = {
    ...DEFAULT_SIMULATION,
    ...config,
  }

  const engine = createGame({ seed, useFastThrust })
  const { state, rng } = engine
  startPlayer(state, PLAYER_ID, rng)
  const player = state.players.get(PLAYER_ID)
  if (player == null) throw new Error('The player did not join')
  player.lives = spareShips

  const metrics: GameMetrics = {
    score: 0,
    deaths: 0,
    shotsFired: 0,
    shotsHit: 0,
    distanceTraveled: 0,
    timeAlive: 0,
    elapsedTicks: 0,
    aliveFrames: 0,
    thrustFrames: 0,
    fireFrames: 0,
    leftFrames: 0,
    rightFrames: 0,
  }
  const hooks: EngineHooks = {
    onCollision: (_a, _b, type) => {
      if (type === 'bullet-rock') metrics.shotsHit++
    },
    onPlayerDied: () => {
      metrics.deaths++
    },
  }
  const context: AgentContext = {
    rng,
    memory: {},
    executor,
    spatialQueries: engine,
  }
  const inputs: PlayerInputs = {}
  let firedAt: number | null = null

  while (state.endedAt == null && metrics.elapsedTicks < maxTicks) {
    const pressed = agent(state, PLAYER_ID, context)
    if (player.alive) {
      metrics.aliveFrames++
      if (pressed.thrust) metrics.thrustFrames++
      if (pressed.fire) metrics.fireFrames++
      if (pressed.left) metrics.leftFrames++
      if (pressed.right) metrics.rightFrames++
    }
    inputs[PLAYER_ID] = pressed
    engine.tick(inputs, dtMs, hooks)
    metrics.elapsedTicks++

    const ship =
      player.shipId == null ? undefined : state.ships.get(player.shipId)
    if (ship == null) continue
    metrics.distanceTraveled +=
      ship.angularVelocity.length() * RADIUS * (dtMs / 1000)
    if (ship.firedAt !== firedAt) {
      firedAt = ship.firedAt
      if (firedAt != null) metrics.shotsFired++
    }
  }
  metrics.timeAlive = state.now

  // A shot that is still in the air counts, although the pilot crashed.
  if (!player.alive) engine.landShots(dtMs, hooks)
  metrics.score = player.score
  return metrics
}
