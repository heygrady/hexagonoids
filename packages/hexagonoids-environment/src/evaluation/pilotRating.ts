import {
  BULLET_SPEED,
  copyGame,
  createGame,
  createRulePilot,
  type EngineHooks,
  getShipAxes,
  HOME,
  ROCK_LARGE_SPEED,
  ROCK_MEDIUM_SPEED,
  ROCK_SMALL_SPEED,
  startArena,
  startPlayer,
  unitPointToQuaternion,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import { type CloseCall, getsAway } from './dodging.js'
import type { CreatePilot } from './flyTogether.js'
import { runTimeTrialExam, type TimeTrialExamResult } from './timeTrialExam.js'

const DEG_TO_RAD = Math.PI / 180
const PLAYER_ID = 'player-1'
const ENEMY_ID = 'enemy-1'
const DEFAULT_DT_MS = 33
const ARENA_EVAL_SEEDS = [
  'pilot-rating-arena-1',
  'pilot-rating-arena-2',
  'pilot-rating-arena-3',
  'pilot-rating-arena-4',
]
const ARENA_EVAL_TICKS = 1200
const ARENA_EVAL_SEATS = 4
const ARENA_EVAL_GLOBE_ROCKS = 40
const RULE_BASED_COMBAT_TARGET = 75
/** Matches `FULL_AIM` in `goals.ts` so blind spraying does not dominate combat score. */
const FULL_AIM = 0.3

interface Vec3Like {
  readonly x: number
  readonly y: number
  readonly z: number
}

function cross(a: Vec3Like, b: Vec3Like): Vector3 {
  return new Vector3(
    a.y * b.z - a.z * b.y,
    a.z * b.x - a.x * b.z,
    a.x * b.y - a.y * b.x
  )
}

interface EvasionHazard {
  readonly kind: 'rock' | 'bullet'
  readonly rockSize?: 0 | 1 | 2
  readonly bearingDeg: number
  readonly distanceDeg: number
  /** Speed toward the ship along the connecting geodesic (rad/s). */
  readonly speedToward: number
  /** Lateral speed perpendicular to the bearing (rad/s). */
  readonly speedLateral?: number
}

interface EvasionScenario {
  readonly id: string
  readonly shipVelRight?: number
  readonly shipVelForward?: number
  readonly hazards: readonly EvasionHazard[]
}

/**
 * Twelve deterministic Close-Call survival snapshots (8 rock + 4 enemy-bullet/combo).
 * Without evasive steering/thrust, each hazard hits the ship well within 3 seconds.
 */
const EVASION_SCENARIOS: readonly EvasionScenario[] = [
  {
    id: 'rock-head-on-large',
    hazards: [
      {
        kind: 'rock',
        rockSize: 2,
        bearingDeg: 0,
        distanceDeg: 10,
        speedToward: ROCK_LARGE_SPEED * 1.4,
      },
    ],
  },
  {
    id: 'rock-head-on-medium',
    hazards: [
      {
        kind: 'rock',
        rockSize: 1,
        bearingDeg: 0,
        distanceDeg: 9,
        speedToward: ROCK_MEDIUM_SPEED * 1.4,
      },
    ],
  },
  {
    id: 'rock-head-on-small-fast',
    hazards: [
      {
        kind: 'rock',
        rockSize: 0,
        bearingDeg: 0,
        distanceDeg: 8,
        speedToward: ROCK_SMALL_SPEED * 1.6,
      },
    ],
  },
  {
    id: 'rock-crossing-left',
    hazards: [
      {
        kind: 'rock',
        rockSize: 1,
        bearingDeg: -85,
        distanceDeg: 9,
        speedToward: ROCK_MEDIUM_SPEED * 1.5,
      },
    ],
  },
  {
    id: 'rock-crossing-right',
    hazards: [
      {
        kind: 'rock',
        rockSize: 1,
        bearingDeg: 85,
        distanceDeg: 9,
        speedToward: ROCK_MEDIUM_SPEED * 1.5,
      },
    ],
  },
  {
    id: 'rock-overtake-behind',
    hazards: [
      {
        kind: 'rock',
        rockSize: 2,
        bearingDeg: 180,
        distanceDeg: 9,
        speedToward: ROCK_LARGE_SPEED * 1.5,
      },
    ],
  },
  {
    id: 'rock-pincer-pair',
    hazards: [
      {
        kind: 'rock',
        rockSize: 1,
        bearingDeg: -35,
        distanceDeg: 10,
        speedToward: ROCK_MEDIUM_SPEED * 1.4,
      },
      {
        kind: 'rock',
        rockSize: 1,
        bearingDeg: 35,
        distanceDeg: 10,
        speedToward: ROCK_MEDIUM_SPEED * 1.4,
      },
    ],
  },
  {
    id: 'rock-drifting-approach',
    shipVelForward: ROCK_MEDIUM_SPEED,
    hazards: [
      {
        kind: 'rock',
        rockSize: 2,
        bearingDeg: 10,
        distanceDeg: 10,
        speedToward: ROCK_LARGE_SPEED * 0.8,
      },
    ],
  },
  {
    id: 'bullet-head-on',
    hazards: [
      {
        kind: 'bullet',
        bearingDeg: 0,
        distanceDeg: 10,
        speedToward: BULLET_SPEED,
      },
    ],
  },
  {
    id: 'bullet-crossing-right',
    hazards: [
      {
        kind: 'bullet',
        bearingDeg: 90,
        distanceDeg: 9,
        speedToward: BULLET_SPEED,
      },
    ],
  },
  {
    id: 'bullet-dual-converging',
    hazards: [
      {
        kind: 'bullet',
        bearingDeg: -45,
        distanceDeg: 10,
        speedToward: BULLET_SPEED,
      },
      {
        kind: 'bullet',
        bearingDeg: 45,
        distanceDeg: 10,
        speedToward: BULLET_SPEED,
      },
    ],
  },
  {
    id: 'bullet-and-rock-combo',
    hazards: [
      {
        kind: 'bullet',
        bearingDeg: -30,
        distanceDeg: 9,
        speedToward: BULLET_SPEED,
      },
      {
        kind: 'rock',
        rockSize: 1,
        bearingDeg: 20,
        distanceDeg: 10,
        speedToward: ROCK_MEDIUM_SPEED * 1.4,
      },
    ],
  },
]

function buildEvasionCall(scenario: EvasionScenario): CloseCall {
  const game = createGame({
    seed: `evasion:${scenario.id}`,
    world: HOME,
    useFastThrust: true,
  })
  const { state } = game
  state.mode = 'arena'
  state.rockSupply = false
  state.rocks.clear()
  state.ships.clear()
  state.bullets.clear()
  state.players.clear()

  const up: Vec3Like = { x: 0, y: 1, z: 0 }
  const shipOrientation = unitPointToQuaternion(up.x, up.y, up.z)
  const axes = getShipAxes({ orientation: shipOrientation, yaw: 0 })
  const fwd: Vec3Like = {
    x: axes.forwardX,
    y: axes.forwardY,
    z: axes.forwardZ,
  }
  const right: Vec3Like = { x: axes.rightX, y: axes.rightY, z: axes.rightZ }

  const shipVelRight = scenario.shipVelRight ?? 0
  const shipVelForward = scenario.shipVelForward ?? 0
  const shipVelVec: Vec3Like = {
    x: right.x * shipVelRight + fwd.x * shipVelForward,
    y: right.y * shipVelRight + fwd.y * shipVelForward,
    z: right.z * shipVelRight + fwd.z * shipVelForward,
  }

  startPlayer(state, PLAYER_ID, game.rng)
  const player = state.players.get(PLAYER_ID)
  const ship = player?.shipId != null ? state.ships.get(player.shipId) : null
  if (ship != null) {
    ship.orientation = shipOrientation
    ship.x = up.x
    ship.y = up.y
    ship.z = up.z
    ship.yaw = 0
    ship.angularVelocity = cross(up, shipVelVec)
    ship.alive = true
    ship.firedAt = null
  }
  if (player != null) {
    player.regeneratedAt = null
    player.alive = true
  }

  for (let i = 0; i < scenario.hazards.length; i++) {
    const h = scenario.hazards[i]
    if (h === undefined) continue
    const bearing = h.bearingDeg * DEG_TO_RAD
    const dist = h.distanceDeg * DEG_TO_RAD
    const cosB = Math.cos(bearing)
    const sinB = Math.sin(bearing)
    const dir: Vec3Like = {
      x: fwd.x * cosB + right.x * sinB,
      y: fwd.y * cosB + right.y * sinB,
      z: fwd.z * cosB + right.z * sinB,
    }
    // Perpendicular direction in tangent plane (to the right of dir).
    const perp: Vec3Like = {
      x: up.y * dir.z - up.z * dir.y,
      y: up.z * dir.x - up.x * dir.z,
      z: up.x * dir.y - up.y * dir.x,
    }
    const cosD = Math.cos(dist)
    const sinD = Math.sin(dist)
    const pos: Vec3Like = {
      x: up.x * cosD + dir.x * sinD,
      y: up.y * cosD + dir.y * sinD,
      z: up.z * cosD + dir.z * sinD,
    }
    // Tangent direction pointing back toward the north pole along the great circle.
    const toShip: Vec3Like = {
      x: up.x * sinD - dir.x * cosD,
      y: up.y * sinD - dir.y * cosD,
      z: up.z * sinD - dir.z * cosD,
    }
    const lat = h.speedLateral ?? 0
    const vel: Vec3Like = {
      x: toShip.x * h.speedToward + perp.x * lat,
      y: toShip.y * h.speedToward + perp.y * lat,
      z: toShip.z * h.speedToward + perp.z * lat,
    }
    const angVel = cross(pos, vel)
    const orientation = unitPointToQuaternion(pos.x, pos.y, pos.z)

    if (h.kind === 'rock') {
      const size = h.rockSize ?? 1
      const id = `evasion-rock-${scenario.id}-${i}`
      state.rocks.set(id, {
        id,
        orientation,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        angularVelocity: angVel,
        size,
        value: size === 0 ? 200 : size === 1 ? 100 : 50,
      })
    } else {
      const id = `evasion-bullet-${scenario.id}-${i}`
      state.bullets.set(id, {
        id,
        playerId: ENEMY_ID,
        orientation,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        angularVelocity: angVel,
        firedAt: 0,
        isFromAfar: false,
      })
    }
  }

  return {
    playerId: PLAYER_ID,
    copy: copyGame(state),
  }
}

let cachedEvasionCalls: CloseCall[] | null = null
function getEvasionCalls(): CloseCall[] {
  if (cachedEvasionCalls === null) {
    cachedEvasionCalls = EVASION_SCENARIOS.map(buildEvasionCall)
  }
  return cachedEvasionCalls
}

interface ArenaEvalResult {
  avgPoints: number
  hits: number
  shotsFired: number
}

function runCombatArena(
  createPilot: CreatePilot,
  dtMs: number
): ArenaEvalResult {
  let totalPoints = 0
  let totalHits = 0
  let totalShots = 0

  for (const seed of ARENA_EVAL_SEEDS) {
    const game = createGame({ seed, world: HOME, useFastThrust: true })
    const { state, rng } = game
    startArena(state, PLAYER_ID, ARENA_EVAL_SEATS, rng, ARENA_EVAL_GLOBE_ROCKS)

    const candidate = createPilot(game)
    const opponentPilots = new Map<string, ReturnType<typeof createRulePilot>>()
    for (const [id] of state.players) {
      if (id !== PLAYER_ID) opponentPilots.set(id, createRulePilot(rng))
    }

    const player = state.players.get(PLAYER_ID)
    if (player != null) {
      player.lives = Number.MAX_SAFE_INTEGER
    }

    let lastFiredAt = state.ships.get(player?.shipId ?? '')?.firedAt
    let points = 0
    let hits = 0
    let shots = 0

    const hooks: EngineHooks = {
      onScoreChanged: (id, _score, gained) => {
        if (id === PLAYER_ID) {
          points += gained
          hits++
        }
      },
    }

    for (let tick = 0; tick < ARENA_EVAL_TICKS; tick++) {
      const inputs: Record<
        string,
        { left: boolean; right: boolean; thrust: boolean; fire: boolean }
      > = {}
      for (const [id, p] of state.players) {
        if (!p.alive) continue
        if (id === PLAYER_ID) {
          inputs[id] = candidate.fly(state, id)
        } else {
          const opp = opponentPilots.get(id)
          if (opp !== undefined) inputs[id] = opp.fly(state, id)
        }
      }
      game.tick(inputs, dtMs, hooks)
      const ship = state.ships.get(player?.shipId ?? '')
      if (ship?.firedAt !== undefined && ship.firedAt !== lastFiredAt) {
        shots++
        lastFiredAt = ship.firedAt
      }
    }

    totalPoints += points
    totalHits += hits
    totalShots += shots
  }

  return {
    avgPoints: totalPoints / ARENA_EVAL_SEEDS.length,
    hits: totalHits,
    shotsFired: totalShots,
  }
}

let cachedRuleBenchmark: number | null = null
function getRuleBasedCombatBenchmark(dtMs: number): number {
  if (cachedRuleBenchmark === null) {
    const res = runCombatArena(({ rng }) => createRulePilot(rng), dtMs)
    const hr = res.hits / Math.max(1, res.shotsFired)
    cachedRuleBenchmark = Math.max(
      1,
      res.avgPoints * Math.min(1, hr / FULL_AIM)
    )
  }
  return cachedRuleBenchmark
}

export interface PilotRating {
  /** Mean of all 4 axes (`0–100`). */
  overall: number
  /** Marksmanship (`0–100`) from the 8 deterministic time-trial intercept tests. */
  marksmanship: number
  /** Evasion (`0–100`) from the 12 deterministic Close-Call survival snapshots. */
  evasion: number
  /** Accuracy & shot discipline (`0–100`) across time trials and combat arena. */
  accuracy: number
  /** Combat (`0–100`) normalized vs rule-based pilot in unseen 4-ship arena matches. */
  combat: number
  /** Underlying details for diagnostics and telemetry. */
  details: {
    timeTrial: TimeTrialExamResult
    evasionSurvived: number
    evasionTotal: number
    arenaAvgPoints: number
    arenaBenchmarkPoints: number
    arenaHitRate: number
  }
}

const clamp100 = (value: number): number => Math.min(100, Math.max(0, value))

/**
 * Evaluate a pilot across all 4 orthogonal axes: Marksmanship, Evasion, Accuracy, and Combat.
 */
export function ratePilot(
  createPilot: CreatePilot,
  dtMs: number = DEFAULT_DT_MS
): PilotRating {
  const timeTrial = runTimeTrialExam(createPilot, dtMs)
  const marksmanship = clamp100(timeTrial.marksmanship)

  const calls = getEvasionCalls()
  let evasionSurvived = 0
  for (const call of calls) {
    if (getsAway(createPilot, call, dtMs)) evasionSurvived++
  }
  const evasion = clamp100((evasionSurvived / Math.max(1, calls.length)) * 100)

  const arena = runCombatArena(createPilot, dtMs)
  const arenaBenchmarkPoints = getRuleBasedCombatBenchmark(dtMs)
  const arenaHitRate = arena.hits / Math.max(1, arena.shotsFired)

  const trialAccuracy =
    timeTrial.hitRate * 0.5 + timeTrial.avgShotEfficiency * 0.5
  const accuracy = clamp100((0.6 * trialAccuracy + 0.4 * arenaHitRate) * 100)

  const effectiveArenaPoints =
    arena.avgPoints * Math.min(1, arenaHitRate / FULL_AIM)
  const combat = clamp100(
    (effectiveArenaPoints / arenaBenchmarkPoints) * RULE_BASED_COMBAT_TARGET
  )

  const overall = (marksmanship + evasion + accuracy + combat) / 4

  return {
    overall,
    marksmanship,
    evasion,
    accuracy,
    combat,
    details: {
      timeTrial,
      evasionSurvived,
      evasionTotal: calls.length,
      arenaAvgPoints: arena.avgPoints,
      arenaBenchmarkPoints,
      arenaHitRate,
    },
  }
}
