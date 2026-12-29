import {
  createRulePilot,
  type EngineHooks,
  type GameState,
  PLAYER_STARTING_LIVES,
  type PlayerInputs,
  type PlayerState,
} from '@heygrady/hexagonoids-engine'

import { createNeatAgent } from '../agents/neatAgent.js'
import type { AgentContext, AgentFn, StaticExecutor } from '../agents/types.js'
import { WasmSimulation } from '../native/wasmSimulation.js'
import { createFlightRecorder, type GameMetrics } from './flightRecorder.js'
import { type Goal, scoreFlight } from './goals.js'
import { LEARNING_SPEED, push } from './push.js'

export interface SimulationConfig {
  /** The game stops after this many steps, if a ship still flies then. */
  maxTicks: number
  /** Length of a step in milliseconds. */
  dtMs: number
  useFastThrust: boolean
  /** How many ships follow the agent's first one. With 0 the game ends at its first crash. */
  spareShips: number
  /**
   * How many other ships there are in the arena. With 0 the agent is alone, in the place of the person, and there are more and
   * more rocks. With more it comes in and comes back like any opponent. Rule-based pilots fly the others, one of them in the
   * place of the person.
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

const PERSON_ID = 'player-1'
const OPPONENT_ID = 'opponent-1'

/** Starts the game, and returns the player that the agent flies for. */
function join(sim: WasmSimulation, others: number): PlayerState {
  sim.startArena(others)
  // A round is over when the person has no ship left. This one never runs out.
  sim.setPlayerLives(PERSON_ID, Number.MAX_SAFE_INTEGER)
  const player = sim.state.players.get(others === 0 ? PERSON_ID : OPPONENT_ID)
  if (player == null) throw new Error('The player did not join')
  return player
}

/** Lets an agent play one game without drawing it. The same seed gives the same game. */
export function simulateGame(
  agent: AgentFn,
  config: Partial<SimulationConfig>,
  seed: string,
  executor?: StaticExecutor
): GameMetrics {
  const { maxTicks, dtMs, spareShips, others, startSpeed, isOver } = {
    ...DEFAULT_SIMULATION,
    ...config,
  }

  const sim = WasmSimulation.create({ seed, personId: PERSON_ID })
  try {
    const { state, rng } = sim
    const player = join(sim, others)
    const otherPilots = [...state.players.keys()]
      .filter((id) => id !== player.id)
      .map((id) => ({ id, pilot: createRulePilot(rng) }))

    const recorder = createFlightRecorder(state, player, dtMs)
    const { metrics } = recorder
    const begin = () => {
      const curPlayer = state.players.get(player.id)
      const ship = state.ships.get(curPlayer?.shipId ?? '')
      if (startSpeed > 0 && ship != null) {
        push(ship, state.world, startSpeed, rng)
        sim.setShipVelocity(
          ship.id,
          ship.angularVelocity.x,
          ship.angularVelocity.y,
          ship.angularVelocity.z
        )
      }
    }
    begin()
    const hooks: EngineHooks = {
      onScoreChanged: (playerId, _score, points) => {
        if (playerId === player.id) recorder.hit(points)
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

    while (
      metrics.deaths <= spareShips &&
      metrics.elapsedTicks < maxTicks &&
      isOver?.(metrics, state) !== true
    ) {
      const pressed = agent(state, player.id, context)
      recorder.beforeStep(pressed)
      inputs[player.id] = pressed
      for (const { id, pilot } of otherPilots) inputs[id] = pilot.fly(state, id)
      sim.tick(inputs, dtMs, hooks)
      recorder.afterStep()
    }
    metrics.timeAlive = state.now

    // A shot that is still in the air counts, although the pilot crashed.
    if (state.players.get(player.id)?.alive !== true) sim.landShots(dtMs, hooks)
    return metrics
  } finally {
    sim.dispose()
  }
}

/** What a network's flight is worth for a goal, alone in the arena. It ends at the first crash. */
export function flyForGoal(
  executor: StaticExecutor,
  goal: Goal,
  seed: string,
  maxTicks = DEFAULT_SIMULATION.maxTicks
): number {
  const config = { spareShips: 0, startSpeed: LEARNING_SPEED, maxTicks }
  return scoreFlight(
    goal,
    simulateGame(createNeatAgent(), config, seed, executor)
  )
}
