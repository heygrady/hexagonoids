import {
  ARENA_KILL_VALUE,
  createGame,
  createRulePilot,
  type EngineHooks,
  type EngineInstance,
  type GameState,
  headingToAngularVelocity,
  MAX_SPEED,
  PLAYER_STARTING_LIVES,
  type PlayerInputs,
  type PlayerState,
  RADIUS,
  type ShipState,
  startArena,
  startPlayer,
} from '@heygrady/hexagonoids-engine'
import type { RNG } from '@neat-evolution/utils'

import { createNeatAgent } from '../agents/neatAgent.js'
import type { AgentContext, AgentFn, StaticExecutor } from '../agents/types.js'
import { type Goal, scoreFlight } from './goals.js'

export interface SimulationConfig {
  /** The game stops after this many steps, if a ship still flies then. */
  maxTicks: number
  /** Length of a step in milliseconds. */
  dtMs: number
  useFastThrust: boolean
  /** How many ships follow the agent's first one. With 0 the game ends at its first crash. */
  spareShips: number
  /**
   * How many other ships there are. With 0 it is a game of Play. With more it is the arena, and the agent comes in
   * and comes back like any opponent there. Rule-based pilots fly the others, one of them in the place of the
   * person.
   */
  others: number
  /**
   * The agent's ships come in at a speed up to this share of the top speed, in any direction. With 0 they rest, as in the
   * game. A pilot that learns has to fly from the first second.
   */
  startSpeed: number
  /** The game also stops when this says so. It is asked after each step. */
  isOver?: (metrics: GameMetrics, state: GameState) => boolean
}

/** A whole game, or ten minutes of it: a good pilot can fly for longer. */
export const DEFAULT_SIMULATION: SimulationConfig = {
  maxTicks: 18_000,
  dtMs: 33,
  useFastThrust: true,
  spareShips: PLAYER_STARTING_LIVES,
  others: 0,
  startSpeed: 0,
}

/** Something that a pilot's bullet destroyed. */
export interface Hit {
  what: 'rock' | 'ship'
  points: number
  /** How fast the pilot's ship flew at that moment, as a share of the top speed. */
  speed: number
}

/** A ship that flies at least this share of the top speed counts as moving. */
export const MOVING_SPEED = 0.2

/** Another ship is near within 14 degrees. That is about what a player sees around the ship. */
const NEAR_DOT = Math.cos((14 / 180) * Math.PI)

/** Whether another ship is that near. */
function hasCompany({ ships }: GameState, ship: ShipState): boolean {
  for (const other of ships.values()) {
    const dot = other.x * ship.x + other.y * ship.y + other.z * ship.z
    if (other !== ship && dot > NEAR_DOT) return true
  }
  return false
}

/** What a pilot did in one game. */
export interface GameMetrics {
  /** All points together, also those that an opponent of the arena loses with its last ship. */
  score: number
  deaths: number
  shotsFired: number
  /** Every hit, in order. */
  hits: Hit[]
  /** How far the ships flew, in world units. */
  distanceTraveled: number
  /** Milliseconds of the game: until the last crash, or until time ran out. */
  timeAlive: number
  elapsedTicks: number
  /** Steps in which a ship was flying. */
  aliveFrames: number
  /** Milliseconds in which it moved, see `MOVING_SPEED`. */
  timeMoving: number
  /** Milliseconds of those in which another ship was near. */
  timeNearShips: number
  /** Steps of those in which the button was down. */
  thrustFrames: number
  fireFrames: number
  leftFrames: number
  rightFrames: number
}

/** Lets a ship fly off somewhere, up to a share of the top speed. */
function push(ship: ShipState, startSpeed: number, rng: RNG): void {
  ship.yaw = rng.gen() * Math.PI * 2
  ship.angularVelocity = headingToAngularVelocity(
    ship.orientation,
    rng.gen() * Math.PI * 2,
    rng.gen() * startSpeed * MAX_SPEED
  )
}

const PERSON_ID = 'player-1'
const OPPONENT_ID = 'opponent-1'

/** Starts the game, and returns the player that the agent flies for. */
function join(
  { state, rng }: EngineInstance,
  others: number,
  spareShips: number
): PlayerState {
  if (others === 0) {
    startPlayer(state, PERSON_ID, rng)
  } else {
    startArena(state, PERSON_ID, others, rng)
    // The arena is over when the person has no ship left. This one never runs out.
    const person = state.players.get(PERSON_ID)
    if (person != null) person.lives = Number.MAX_SAFE_INTEGER
  }
  const player = state.players.get(others === 0 ? PERSON_ID : OPPONENT_ID)
  if (player == null) throw new Error('The player did not join')
  if (others === 0) player.lives = spareShips
  return player
}

/** Lets an agent play one game without drawing it. The same seed gives the same game. */
export function simulateGame(
  agent: AgentFn,
  config: Partial<SimulationConfig>,
  seed: string,
  executor?: StaticExecutor
): GameMetrics {
  const {
    maxTicks,
    dtMs,
    useFastThrust,
    spareShips,
    others,
    startSpeed,
    isOver,
  } = { ...DEFAULT_SIMULATION, ...config }

  const engine = createGame({ seed, useFastThrust })
  const { state, rng } = engine
  const player = join(engine, others, spareShips)
  const otherPilots = [...state.players.keys()]
    .filter((id) => id !== player.id)
    .map((id) => ({ id, pilot: createRulePilot(rng) }))

  const metrics: GameMetrics = {
    score: 0,
    deaths: 0,
    shotsFired: 0,
    hits: [],
    distanceTraveled: 0,
    timeAlive: 0,
    elapsedTicks: 0,
    aliveFrames: 0,
    timeMoving: 0,
    timeNearShips: 0,
    thrustFrames: 0,
    fireFrames: 0,
    leftFrames: 0,
    rightFrames: 0,
  }
  let speed = 0
  const begin = () => {
    const ship = state.ships.get(player.shipId ?? '')
    if (startSpeed > 0 && ship != null) push(ship, startSpeed, rng)
  }
  begin()
  const hooks: EngineHooks = {
    onScoreChanged: (playerId, _score, points) => {
      if (playerId !== player.id) return
      metrics.score += points
      metrics.hits.push({
        what: points === ARENA_KILL_VALUE ? 'ship' : 'rock',
        points,
        speed,
      })
    },
    onPlayerDied: (playerId) => {
      if (playerId === player.id) metrics.deaths++
    },
    onPlayerRegenerated: (playerId) => {
      if (playerId === player.id) begin()
    },
  }
  const context: AgentContext = {
    rng,
    memory: {},
    executor,
  }
  const inputs: PlayerInputs = {}
  let firedAt: number | null = null

  while (
    metrics.deaths <= spareShips &&
    metrics.elapsedTicks < maxTicks &&
    isOver?.(metrics, state) !== true
  ) {
    const pressed = agent(state, player.id, context)
    const flying = player.shipId == null ? null : state.ships.get(player.shipId)
    if (flying != null) {
      speed = flying.angularVelocity.length() / MAX_SPEED
      metrics.aliveFrames++
      if (speed >= MOVING_SPEED) {
        metrics.timeMoving += dtMs
        if (hasCompany(state, flying)) metrics.timeNearShips += dtMs
      }
      if (pressed.thrust) metrics.thrustFrames++
      if (pressed.fire) metrics.fireFrames++
      if (pressed.left) metrics.leftFrames++
      if (pressed.right) metrics.rightFrames++
    }
    inputs[player.id] = pressed
    for (const { id, pilot } of otherPilots) inputs[id] = pilot.fly(state, id)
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
  return metrics
}

/** Pilots learn from ships that come in at up to half of the top speed. */
const LEARNING_SPEED = 0.5

/** What a network's flight in one game is worth for a goal. It ends at the first crash. */
export function flyForGoal(
  executor: StaticExecutor,
  goal: Goal,
  seed: string,
  maxTicks = DEFAULT_SIMULATION.maxTicks
): number {
  const config = {
    others: goal.others,
    spareShips: 0,
    startSpeed: LEARNING_SPEED,
    maxTicks,
  }
  return scoreFlight(
    goal,
    simulateGame(createNeatAgent(), config, seed, executor)
  )
}
