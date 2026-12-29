import {
  ARENA_KILL_VALUE,
  BULLET_LIFETIME,
  type BurstFuel,
  createRulePilot,
  type EngineHooks,
  HOME,
  type Pilot,
  type PlayerInputs,
  type World,
} from '@heygrady/hexagonoids-engine'

import {
  createNetworkPilot,
  type PilotGame,
} from '../agents/createNetworkPilot.js'
import type { StaticExecutor } from '../agents/types.js'
import {
  getPackedPhenotype,
  type PackedPhenotype,
} from '../native/packedPhenotype.js'
import { getAcceleratedRunner } from '../native/registry.js'
import { WasmSimulation } from '../native/wasmSimulation.js'
import {
  type AimMode,
  type CloseCall,
  createLookBack,
  getsAway,
  hitsTarget,
  matchesAimMode,
} from './dodging.js'
import {
  createFlightRecorder,
  type FlightRecorder,
  type GameMetrics,
} from './flightRecorder.js'
import { type Goal, scoreFlight } from './goals.js'
import { LEARNING_SPEED, push } from './push.js'

export interface WorldConfig {
  /** The globe that they fly on. */
  world: World
  /** How many of them fly at once, as opponents of each other. By default a small world has fewer, see `seatsOn`. */
  seats: number
  /** A flight ends after this many steps, if the ship still flies then. */
  maxTicks: number
  /** Length of a step in milliseconds. */
  dtMs: number
  /** Ships come in at a speed up to this share of the top speed, in any direction. */
  startSpeed: number
  /** Rock density for the globe, expressed in Home-equivalent large rocks. Defaults to High density (80). */
  globeRocks?: number
  /** Which kills replenish burst reserve for candidate opponents. Defaults to `'both'`. */
  burstFuel?: BurstFuel
  /** Hears of the moment two seconds before one of them hit a rock or enemy bullet. */
  onCloseCall?: (moment: CloseCall) => void
  /** Hears of the moment two seconds before a pilot landed a goal-relevant shot. */
  onAimMoment?: (moment: CloseCall) => void
  /** Which hits count for aiming moments: 0 = off, 1 = ship, 2 = rock, 3 = any. */
  aimMode?: AimMode
  /**
   * Optional frozen opponent networks (e.g. Hall-of-Fame champions) appended to each world.
   * They share the arena with candidate networks, but their scores are omitted from the returned array.
   */
  opponents?: readonly StaticExecutor[]
}

/** High-density training arena on Home (r = 5.0): 14 seats and 80 large-rock equivalents. */
const TRAINING_SEATS = 14
const TRAINING_GLOBE_ROCKS = 80

export const DEFAULT_WORLD: WorldConfig = {
  world: HOME,
  seats: TRAINING_SEATS,
  maxTicks: 3_600,
  dtMs: 33,
  startSpeed: LEARNING_SPEED,
  globeRocks: TRAINING_GLOBE_ROCKS,
}

/**
 * How many fly at once on a world. Opponents come in around the person, so a world with half the radius is as full with half
 * as many. A larger world has no more than Home's training arena.
 */
const seatsOn = ({ radius }: World): number =>
  Math.max(
    2,
    Math.min(
      TRAINING_SEATS,
      Math.round((TRAINING_SEATS * radius) / HOME.radius)
    )
  )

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
  const {
    world,
    seats,
    maxTicks,
    dtMs,
    startSpeed,
    globeRocks,
    burstFuel = 'both',
    onCloseCall,
    onAimMoment,
    aimMode = 0,
  } = {
    ...DEFAULT_WORLD,
    ...(config.world !== undefined && { seats: seatsOn(config.world) }),
    ...config,
  }
  const sim = WasmSimulation.create({
    seed,
    world,
    personId: PERSON_ID,
  })
  const { state, rng } = sim
  sim.startArena(seats, globeRocks)
  for (const p of state.players.values()) {
    if (p.opponent) sim.setPlayerBurstFuel(p.id, burstFuel)
  }
  // The arena is over when the person has no ship left. This one never runs out.
  sim.setPlayerLives(PERSON_ID, Number.MAX_SAFE_INTEGER)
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
  const lookBack =
    onCloseCall !== undefined || (onAimMoment !== undefined && aimMode > 0)
      ? createLookBack(sim)
      : undefined

  const hooks: EngineHooks = {
    onPlayerRegenerated: (id) => {
      const player = state.players.get(id)
      const ship = state.ships.get(player?.shipId ?? '')
      if (player === undefined || ship === undefined || id === PERSON_ID) return
      landed.delete(id)
      const next = line.shift()
      if (next === undefined) {
        sim.killPlayer(id)
        sim.removePlayer(id)
        return
      }
      push(ship, world, startSpeed, rng)
      sim.setShipVelocity(
        ship.id,
        ship.angularVelocity.x,
        ship.angularVelocity.y,
        ship.angularVelocity.z
      )
      const recorder = createFlightRecorder(state, player, dtMs)
      results[next.i]?.push(recorder.metrics)
      flying.set(id, {
        pilot: next.create(sim),
        recorder,
      })
    },
    onCollision: (a, b, type) => {
      if (type !== 'ship-rock' && type !== 'bullet-ship') return
      const { id } = a.type === 'ship' ? a : b
      if (!flying.has(state.ships.get(id)?.playerId ?? '')) return
      const moment = lookBack?.beforeCrash(id)
      if (moment !== undefined) onCloseCall?.(moment)
    },
    onScoreChanged: (id, _score, points) => {
      if (
        onAimMoment !== undefined &&
        aimMode > 0 &&
        matchesAimMode(aimMode, points === ARENA_KILL_VALUE)
      ) {
        const shipId = state.players.get(id)?.shipId
        const moment =
          shipId != null ? lookBack?.beforeCrash(shipId) : undefined
        if (moment !== undefined) onAimMoment(moment)
      }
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
    if (recorder.metrics.deaths === 0) sim.killPlayer(id)
  }

  try {
    while (line.length > 0 || flying.size > 0) {
      inputs[PERSON_ID] = personPilot.fly(state, PERSON_ID)
      // A ship that comes in during this step flies from the next one on.
      const inTheAir = [...flying]
      for (const [id, { pilot, recorder }] of inTheAir) {
        const pressed = pilot.fly(state, id)
        recorder.beforeStep(pressed)
        inputs[id] = pressed
      }
      lookBack?.look()
      sim.tick(inputs, dtMs, hooks)
      for (const [id, flight] of inTheAir) {
        const { recorder } = flight
        recorder.afterStep()
        const { deaths, elapsedTicks } = recorder.metrics
        if (deaths > 0 || elapsedTicks >= maxTicks) land(id, flight)
      }
    }
    // A shot that is still in the air counts, although nobody flies any more.
    for (let time = 0; time <= BULLET_LIFETIME; time += dtMs) {
      sim.tick({}, dtMs, hooks)
    }
    return results
  } finally {
    lookBack?.dispose()
    sim.dispose()
  }
}

/** How many close calls each network has in a world. */
const CLOSE_CALLS = 8
/** How many aiming moments each network has in a world. */
const AIM_MOMENTS = 8
/** Floor for aiming moment multiplier so early generations still rank by arena points. */
const AIM_FLOOR = 0.35

function aimModeForGoal(goal: Goal): AimMode {
  if (!goal.aimMoments) return 0
  if (goal.ship >= 1 && goal.rock >= 1) return 3
  if (goal.ship >= 1) return 1
  if (goal.rock >= 1) return 2
  return 0
}

function burstFuelCode(fuel: BurstFuel): number {
  if (fuel === 'rocks') return 1
  if (fuel === 'ships') return 2
  return 0
}

const mean = (numbers: readonly number[]) =>
  numbers.reduce((sum, x) => sum + x, 0) / Math.max(1, numbers.length)

/**
 * What networks score for a goal when they fly together: the average of the flights of each.
 *
 * Then all of them get the same close calls, if the goal has them: moments from this world in which a rock was about to hit
 * one of them. The score is multiplied by the square of the share that a network gets away from.
 */
export function scoreTogether(
  networks: readonly StaticExecutor[],
  goal: Goal,
  flights: number,
  seed: string,
  config: Partial<WorldConfig> = {}
): number[] {
  const resolved = {
    ...DEFAULT_WORLD,
    ...(config.world !== undefined && { seats: seatsOn(config.world) }),
    ...config,
  }
  const aimMode = aimModeForGoal(goal)
  const opponents = resolved.opponents ?? []
  const allNetworks =
    opponents.length > 0 ? [...networks, ...opponents] : networks
  const runner = getAcceleratedRunner()
  if (
    runner !== null &&
    resolved.onCloseCall === undefined &&
    resolved.onAimMoment === undefined &&
    networks.length > 0
  ) {
    const packed: PackedPhenotype[] = []
    for (const network of allNetworks) {
      const p = getPackedPhenotype(network)
      if (p === null) {
        throw new Error(
          `Accelerated runner (${runner.kind}) is active, but an executor is missing packedPhenotype v1. Ensure all @neat-evolution/* packages resolve @neat-evolution/executor >= 0.6.0.`
        )
      }
      packed.push(p)
    }
    const result = runner.flyTogether(
      packed,
      flights,
      seed,
      resolved.world.radius,
      resolved.seats,
      resolved.maxTicks,
      resolved.dtMs,
      resolved.startSpeed,
      goal.closeCalls,
      aimMode,
      resolved.globeRocks,
      burstFuelCode(resolved.burstFuel ?? goal.burstFuel ?? 'both')
    )
    return finalizeAcceleratedScores(result, goal, networks.length)
  }

  const pilots = allNetworks.map(
    (network): CreatePilot =>
      (game) =>
        createNetworkPilot(network, game)
  )
  const moments: CloseCall[] = []
  const aimMoments: CloseCall[] = []
  const flown = flyTogether(pilots, flights, seed, {
    ...config,
    burstFuel: resolved.burstFuel ?? goal.burstFuel ?? 'both',
    ...(goal.closeCalls && {
      onCloseCall: (moment: CloseCall) => moments.push(moment),
    }),
    ...(aimMode > 0 && {
      aimMode,
      onAimMoment: (moment: CloseCall) => aimMoments.push(moment),
    }),
  })
  const count = Math.min(CLOSE_CALLS, moments.length)
  const calls = Array.from({ length: count }, (_, i) =>
    moments.at(Math.floor((i * moments.length) / count))
  ).filter((call) => call !== undefined)
  const aimCount = Math.min(AIM_MOMENTS, aimMoments.length)
  const aimCalls = Array.from({ length: aimCount }, (_, i) =>
    aimMoments.at(Math.floor((i * aimMoments.length) / aimCount))
  ).filter((call) => call !== undefined)
  const { dtMs } = { ...DEFAULT_WORLD, ...config }

  return pilots.slice(0, networks.length).map((pilot, i) => {
    let score = mean(
      (flown[i] ?? []).map((flight) => scoreFlight(goal, flight))
    )
    if (calls.length > 0) {
      const share = mean(calls.map((call) => +getsAway(pilot, call, dtMs)))
      score *= share ** 2
    }
    if (aimCalls.length > 0) {
      const aimShare = mean(
        aimCalls.map((call) => +hitsTarget(pilot, call, aimMode, dtMs))
      )
      score *= Math.min(1, AIM_FLOOR + aimShare)
    }
    return score
  })
}

function finalizeAcceleratedScores(
  result: {
    metrics: GameMetrics[][]
    closeCallShares: Array<number | null>
    aimShares?: Array<number | null>
  },
  goal: Goal,
  count: number
): number[] {
  const scores = new Array<number>(count)
  for (let i = 0; i < count; i++) {
    let score = mean(
      (result.metrics[i] ?? []).map((flight) => scoreFlight(goal, flight))
    )
    const share = result.closeCallShares[i]
    if (share !== null && share !== undefined) score *= share ** 2
    const aimShare = result.aimShares?.[i]
    if (aimShare !== null && aimShare !== undefined) {
      score *= Math.min(1, AIM_FLOOR + aimShare)
    }
    scores[i] = score
  }
  return scores
}

/**
 * Score multiple worlds of networks together in a single batch call.
 * When the active accelerated runner exposes `flyTogetherBatch` (Node N-API with Rayon),
 * all worlds execute in parallel across all CPU cores in one FFI crossing.
 * Falls back cleanly to calling `scoreTogether` per world otherwise.
 */
export function scoreTogetherBatch(
  groups: ReadonlyArray<readonly StaticExecutor[]>,
  goal: Goal,
  flights: number,
  seeds: readonly string[],
  config: Partial<WorldConfig> = {}
): number[][] {
  if (groups.length === 0) return []
  const resolved = {
    ...DEFAULT_WORLD,
    ...(config.world !== undefined && { seats: seatsOn(config.world) }),
    ...config,
  }
  const aimMode = aimModeForGoal(goal)
  const opponents = resolved.opponents ?? []
  const runner = getAcceleratedRunner()
  if (
    runner?.flyTogetherBatch !== undefined &&
    resolved.onCloseCall === undefined &&
    resolved.onAimMoment === undefined
  ) {
    const packedOpponents: PackedPhenotype[] = []
    for (const opponent of opponents) {
      const p = getPackedPhenotype(opponent)
      if (p === null) {
        throw new Error(
          `Accelerated runner (${runner.kind}) is active, but an opponent executor is missing packedPhenotype v1. Ensure all @neat-evolution/* packages resolve @neat-evolution/executor >= 0.6.0.`
        )
      }
      packedOpponents.push(p)
    }
    const packedGroups: PackedPhenotype[][] = []
    for (const networks of groups) {
      const packed: PackedPhenotype[] = []
      for (const network of networks) {
        const p = getPackedPhenotype(network)
        if (p === null) {
          throw new Error(
            `Accelerated runner (${runner.kind}) is active, but an executor is missing packedPhenotype v1. Ensure all @neat-evolution/* packages resolve @neat-evolution/executor >= 0.6.0.`
          )
        }
        packed.push(p)
      }
      for (const opp of packedOpponents) packed.push(opp)
      packedGroups.push(packed)
    }
    const batchResults = runner.flyTogetherBatch(
      packedGroups,
      flights,
      seeds,
      resolved.world.radius,
      resolved.seats,
      resolved.maxTicks,
      resolved.dtMs,
      resolved.startSpeed,
      goal.closeCalls,
      aimMode,
      resolved.globeRocks,
      burstFuelCode(resolved.burstFuel ?? goal.burstFuel ?? 'both')
    )
    return batchResults.map((res, gi) =>
      finalizeAcceleratedScores(res, goal, groups[gi]?.length ?? 0)
    )
  }

  return groups.map((networks, i) =>
    scoreTogether(networks, goal, flights, seeds[i] ?? `world:${i}`, config)
  )
}
