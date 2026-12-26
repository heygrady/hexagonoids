import {
  BULLET_LIFETIME,
  createGame,
  createRulePilot,
  type EngineHooks,
  killPlayer,
  type Pilot,
  type PlayerInputs,
  startArena,
} from '@heygrady/hexagonoids-engine'

import {
  createNetworkPilot,
  type PilotGame,
} from '../agents/createNetworkPilot.js'
import type { StaticExecutor } from '../agents/types.js'
import {
  createFlightRecorder,
  type FlightRecorder,
  type GameMetrics,
} from './flightRecorder.js'
import { type Goal, scoreFlight } from './goals.js'
import { LEARNING_SPEED, push } from './push.js'

export interface WorldConfig {
  /** How many of them fly at once, as opponents of each other. */
  seats: number
  /** A flight ends after this many steps, if the ship still flies then. */
  maxTicks: number
  /** Length of a step in milliseconds. */
  dtMs: number
  /** Ships come in at a speed up to this share of the top speed, in any direction. */
  startSpeed: number
}

export const DEFAULT_WORLD: WorldConfig = {
  seats: 10,
  maxTicks: 3_600,
  dtMs: 33,
  startSpeed: LEARNING_SPEED,
}

const PERSON_ID = 'player-1'

/** Makes a pilot for one flight. */
export type CreatePilot = (game: PilotGame) => Pilot

/** A flight that is going on. */
interface Flight {
  pilot: Pilot
  recorder: FlightRecorder
}

/**
 * Lets pilots fly in one world, each in `flights` flights of one ship, and returns what they did there: a list for each
 * pilot. The same seed gives the same world.
 *
 * It is the arena of the game, with a rule-based pilot in the place of the person. These pilots are the opponents, and each
 * other's company. When one has crashed, the next in the line gets its seat, and that ship comes in as any opponent's. So
 * the world stays as full as an arena until nobody waits.
 *
 * That is cheap: a step of the world is a step of every flight in it. A network alone among nine rule-based pilots takes
 * about 30 times as long.
 */
export function flyTogether(
  pilots: readonly CreatePilot[],
  flights: number,
  seed: string,
  config: Partial<WorldConfig> = {}
): GameMetrics[][] {
  const { seats, maxTicks, dtMs, startSpeed } = { ...DEFAULT_WORLD, ...config }
  const game = createGame({ seed, useFastThrust: true })
  const { state, rng } = game
  startArena(state, PERSON_ID, seats, rng)
  const person = state.players.get(PERSON_ID)
  // The arena is over when the person has no ship left. This one never runs out.
  if (person != null) person.lives = Number.MAX_SAFE_INTEGER
  const personPilot = createRulePilot(rng)

  const results: GameMetrics[][] = pilots.map(() => [])
  /** Who still waits. Everybody flies once before anybody flies again. */
  const line = Array.from({ length: flights }, () =>
    pilots.map((create, i) => ({ create, i }))
  ).flat()
  const flying = new Map<string, Flight>()
  /** Whose shots may still be in the air. A new ship comes in later than they last. */
  const landed = new Map<string, FlightRecorder>()
  const inputs: PlayerInputs = {}

  const hooks: EngineHooks = {
    onPlayerRegenerated: (id) => {
      const player = state.players.get(id)
      const ship = state.ships.get(player?.shipId ?? '')
      if (player === undefined || ship === undefined || id === PERSON_ID) return
      landed.delete(id)
      const next = line.shift()
      if (next === undefined) {
        killPlayer(state, id)
        state.players.delete(id)
        return
      }
      push(ship, startSpeed, rng)
      const recorder = createFlightRecorder(state, player, dtMs)
      results[next.i]?.push(recorder.metrics)
      flying.set(id, {
        pilot: next.create(game),
        recorder,
      })
    },
    onScoreChanged: (id, _score, points) => {
      const recorder = flying.get(id)?.recorder ?? landed.get(id)
      recorder?.hit(points)
    },
    onPlayerDied: (id) => {
      const flight = flying.get(id)
      if (flight === undefined) return
      flight.recorder.metrics.deaths++
    },
  }
  const land = (id: string, { recorder }: Flight) => {
    recorder.metrics.timeAlive = recorder.metrics.elapsedTicks * dtMs
    flying.delete(id)
    landed.set(id, recorder)
    delete inputs[id]
    // Its time was over.
    if (recorder.metrics.deaths === 0) killPlayer(state, id)
  }

  while (line.length > 0 || flying.size > 0) {
    inputs[PERSON_ID] = personPilot.fly(state, PERSON_ID)
    // A ship that comes in during this step flies from the next one on.
    const inTheAir = [...flying]
    for (const [id, { pilot, recorder }] of inTheAir) {
      const pressed = pilot.fly(state, id)
      recorder.beforeStep(pressed)
      inputs[id] = pressed
    }
    game.tick(inputs, dtMs, hooks)
    for (const [id, flight] of inTheAir) {
      const { recorder } = flight
      recorder.afterStep()
      const { deaths, elapsedTicks } = recorder.metrics
      if (deaths > 0 || elapsedTicks >= maxTicks) land(id, flight)
    }
  }
  // A shot that is still in the air counts, although nobody flies any more.
  for (let time = 0; time <= BULLET_LIFETIME; time += dtMs) {
    game.tick({}, dtMs, hooks)
  }
  return results
}

/** What networks score for a goal when they fly together: the average of the flights of each. */
export function scoreTogether(
  networks: readonly StaticExecutor[],
  goal: Goal,
  flights: number,
  seed: string,
  config: Partial<WorldConfig> = {}
): number[] {
  const pilots = networks.map(
    (network): CreatePilot =>
      (game) =>
        createNetworkPilot(network, game)
  )
  return flyTogether(pilots, flights, seed, config).map((own) => {
    const points = own.map((flight) => scoreFlight(goal, flight))
    return points.reduce((sum, x) => sum + x, 0) / flights
  })
}
