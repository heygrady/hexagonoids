import {
  ARENA_KILL_VALUE,
  BULLET_LIFETIME,
  BULLET_SPEED,
  createGame,
  defaultPlayerState,
  type EngineHooks,
  getShipAxes,
  HOME,
  RADIUS,
  ROCK_MEDIUM_SPEED,
  ROCK_SMALL_SPEED,
  startPlayer,
  TURN_RATE,
  unitPointToQuaternion,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import type { CreatePilot } from './flyTogether.js'

const DEG_TO_RAD = Math.PI / 180
const PLAYER_ID = 'player-1'
const TARGET_PLAYER_ID = 'target-1'
const TRIAL_MAX_MS = 3000
const DEFAULT_DT_MS = 33

export interface Vec3Like {
  readonly x: number
  readonly y: number
  readonly z: number
}

export interface InterceptSolution {
  /** Whether a bullet fired after turning can reach the target within `BULLET_LIFETIME`. */
  possible: boolean
  /** Signed angle in radians from `shipForward` to the intercept direction (`>0` right, `<0` left). */
  leadAngle: number
  /** Minimum turn time in seconds (`|leadAngle| / TURN_RATE`). */
  turnTime: number
  /** Bullet flight time in seconds along the tangent-plane intercept. */
  flightTime: number
  /** Optimal total time in seconds (`turnTime + flightTime`), or `Infinity` if impossible. */
  minTime: number
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high)

function normalizeVec(v: Vec3Like): Vec3Like {
  const len = Math.hypot(v.x, v.y, v.z)
  if (len < 1e-12) return { x: 0, y: 1, z: 0 }
  return { x: v.x / len, y: v.y / len, z: v.z / len }
}

/**
 * Pure tangent-plane intercept solver on a sphere of radius `worldRadius`.
 *
 * Computes `t_perfect = t_turn + t_flight` using `TURN_RATE`, `BULLET_SPEED`,
 * `BULLET_LIFETIME`, and relative tangent velocity `v_rel = v_target - v_ship`.
 * All speeds and lengths are converted to Home-equivalent radians (`scale = worldRadius / RADIUS`).
 */
export function solveIntercept(
  shipPos: Vec3Like,
  shipVel: Vec3Like,
  shipForward: Vec3Like,
  targetPos: Vec3Like,
  targetVel: Vec3Like,
  worldRadius: number = HOME.radius
): InterceptSolution {
  const up = normalizeVec(shipPos)
  const targetUnit = normalizeVec(targetPos)

  // Project shipForward onto tangent plane orthogonal to up.
  const fDotUp =
    shipForward.x * up.x + shipForward.y * up.y + shipForward.z * up.z
  const rawFwd = {
    x: shipForward.x - fDotUp * up.x,
    y: shipForward.y - fDotUp * up.y,
    z: shipForward.z - fDotUp * up.z,
  }
  const fwd = normalizeVec(rawFwd)
  // Match shipAxes.ts handedness: right = up × forward.
  const right = {
    x: up.y * fwd.z - up.z * fwd.y,
    y: up.z * fwd.x - up.x * fwd.z,
    z: up.x * fwd.y - up.y * fwd.x,
  }

  const scale = worldRadius / RADIUS
  const dot = clamp(
    up.x * targetUnit.x + up.y * targetUnit.y + up.z * targetUnit.z,
    -1,
    1
  )
  const angDist = Math.acos(dot)
  const tr =
    targetUnit.x * right.x + targetUnit.y * right.y + targetUnit.z * right.z
  const ta = targetUnit.x * fwd.x + targetUnit.y * fwd.y + targetUnit.z * fwd.z
  const tLen = Math.hypot(tr, ta)

  // Geodesic tangent-plane displacement in Home radians.
  let px: number
  let py: number
  if (tLen > 1e-12) {
    px = (tr / tLen) * angDist * scale
    py = (ta / tLen) * angDist * scale
  } else if (dot < 0) {
    // Exactly antipodal.
    px = 0
    py = -Math.PI * scale
  } else {
    px = 0
    py = 0
  }

  // Relative velocity in tangent plane (Home radians / second).
  const vRelX = targetVel.x - shipVel.x
  const vRelY = targetVel.y - shipVel.y
  const vRelZ = targetVel.z - shipVel.z
  const vr = (vRelX * right.x + vRelY * right.y + vRelZ * right.z) * scale
  const va = (vRelX * fwd.x + vRelY * fwd.y + vRelZ * fwd.z) * scale

  const bulletLifetimeSec = BULLET_LIFETIME / 1000
  const d2 = px * px + py * py
  const v2 = vr * vr + va * va
  const a = BULLET_SPEED * BULLET_SPEED - v2
  const b = px * vr + py * va

  let flightTime: number
  if (d2 < 1e-12) {
    flightTime = 0
  } else if (Math.abs(a) < 1e-12) {
    flightTime = b < 0 ? -d2 / (2 * b) : Number.POSITIVE_INFINITY
  } else {
    const disc = b * b + a * d2
    if (disc < 0) {
      flightTime = Number.POSITIVE_INFINITY
    } else {
      const sqrtDisc = Math.sqrt(disc)
      const t1 = (b + sqrtDisc) / a
      const t2 = (b - sqrtDisc) / a
      if (t2 > 0 && t1 > 0) {
        flightTime = Math.min(t1, t2)
      } else if (t1 > 0) {
        flightTime = t1
      } else if (t2 > 0) {
        flightTime = t2
      } else {
        flightTime = Number.POSITIVE_INFINITY
      }
    }
  }

  const maxTurnLead = flightTime
  const leadAngle =
    Number.isFinite(maxTurnLead) && d2 >= 1e-12
      ? Math.atan2(px + vr * maxTurnLead, py + va * maxTurnLead)
      : Math.atan2(px, py)
  const turnTime = Math.abs(leadAngle) / TURN_RATE
  const possible =
    Number.isFinite(flightTime) &&
    flightTime >= 0 &&
    flightTime <= bulletLifetimeSec
  const minTime = possible ? turnTime + flightTime : Number.POSITIVE_INFINITY

  return {
    possible,
    leadAngle,
    turnTime,
    flightTime,
    minTime,
  }
}

export interface TimeTrialSpec {
  readonly id: string
  readonly label: string
  readonly kind: 'rock' | 'ship'
  /** Rock size (`0` = small, `1` = medium, `2` = large) when `kind === 'rock'`. */
  readonly rockSize?: 0 | 1 | 2
  /** Bearing offset from ship forward in degrees (`>0` right, `<0` left). */
  readonly bearingDeg: number
  /** Geodesic distance from ship in degrees (Home). */
  readonly distanceDeg: number
  /** Target tangent velocity components in radians/sec (in ship's initial right/forward frame). */
  readonly targetVelRight: number
  readonly targetVelForward: number
  /** Ship initial tangent velocity components in radians/sec (in ship's initial right/forward frame). */
  readonly shipVelRight?: number
  readonly shipVelForward?: number
}

/**
 * Eight curated deterministic 1-ship + 1-target marksmanship trials on Home (`r = 5`).
 */
export const TIME_TRIAL_SPECS: readonly TimeTrialSpec[] = [
  {
    id: 'stationary-medium-ahead',
    label: 'Stationary medium rock ahead (15° offset)',
    kind: 'rock',
    rockSize: 1,
    bearingDeg: 15,
    distanceDeg: 10,
    targetVelRight: 0,
    targetVelForward: 0,
  },
  {
    id: 'stationary-small-off-angle',
    label: 'Stationary small rock off-angle (45° offset)',
    kind: 'rock',
    rockSize: 0,
    bearingDeg: 45,
    distanceDeg: 9,
    targetVelRight: 0,
    targetVelForward: 0,
  },
  {
    id: 'crossing-medium',
    label: 'Crossing medium rock (perpendicular velocity)',
    kind: 'rock',
    rockSize: 1,
    bearingDeg: -32,
    distanceDeg: 10,
    targetVelRight: ROCK_MEDIUM_SPEED,
    targetVelForward: 0,
  },
  {
    id: 'crossing-small-lead',
    label: 'Crossing small rock (requires lead aim)',
    kind: 'rock',
    rockSize: 0,
    bearingDeg: -35,
    distanceDeg: 9,
    targetVelRight: ROCK_SMALL_SPEED,
    targetVelForward: 0,
  },
  {
    id: 'receding-small',
    label: 'Receding small rock (tight BULLET_LIFETIME window)',
    kind: 'rock',
    rockSize: 0,
    bearingDeg: 22,
    distanceDeg: 7.5,
    targetVelRight: 0,
    targetVelForward: ROCK_SMALL_SPEED,
  },
  {
    id: 'behind-flip-medium',
    label: 'Behind-you 180° flip medium rock',
    kind: 'rock',
    rockSize: 1,
    bearingDeg: 180,
    distanceDeg: 10,
    targetVelRight: 0,
    targetVelForward: 0,
  },
  {
    id: 'crossing-ship',
    label: 'Moving ship target crossing',
    kind: 'ship',
    bearingDeg: 32,
    distanceDeg: 10,
    targetVelRight: -ROCK_MEDIUM_SPEED * 1.15,
    targetVelForward: 0,
  },
  {
    id: 'close-fast-rock-drifting',
    label: 'Close-range fast small rock while ship is drifting',
    kind: 'rock',
    rockSize: 0,
    bearingDeg: 40,
    distanceDeg: 7,
    targetVelRight: -ROCK_SMALL_SPEED * 1.25,
    targetVelForward: 0,
    shipVelRight: ROCK_MEDIUM_SPEED * 0.6,
    shipVelForward: ROCK_MEDIUM_SPEED * 0.4,
  },
]

function cross(a: Vec3Like, b: Vec3Like): Vector3 {
  return new Vector3(
    a.y * b.z - a.z * b.y,
    a.z * b.x - a.x * b.z,
    a.x * b.y - a.y * b.x
  )
}

function buildTrialGame(spec: TimeTrialSpec) {
  const game = createGame({
    seed: `time-trial:${spec.id}`,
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

  const shipVelRight = spec.shipVelRight ?? 0
  const shipVelForward = spec.shipVelForward ?? 0
  const shipVelVec: Vec3Like = {
    x: right.x * shipVelRight + fwd.x * shipVelForward,
    y: right.y * shipVelRight + fwd.y * shipVelForward,
    z: right.z * shipVelRight + fwd.z * shipVelForward,
  }
  const shipAngVel = cross(up, shipVelVec)

  startPlayer(state, PLAYER_ID, game.rng)
  const player = state.players.get(PLAYER_ID)
  const ship = player?.shipId != null ? state.ships.get(player.shipId) : null
  if (ship != null) {
    ship.orientation = shipOrientation
    ship.x = up.x
    ship.y = up.y
    ship.z = up.z
    ship.yaw = 0
    ship.angularVelocity = shipAngVel
    ship.alive = true
    ship.firedAt = null
  }
  if (player != null) {
    player.regeneratedAt = null
    player.alive = true
  }

  const bearing = spec.bearingDeg * DEG_TO_RAD
  const dist = spec.distanceDeg * DEG_TO_RAD
  const cosB = Math.cos(bearing)
  const sinB = Math.sin(bearing)
  const dir: Vec3Like = {
    x: fwd.x * cosB + right.x * sinB,
    y: fwd.y * cosB + right.y * sinB,
    z: fwd.z * cosB + right.z * sinB,
  }
  const cosD = Math.cos(dist)
  const sinD = Math.sin(dist)
  const targetPos: Vec3Like = {
    x: up.x * cosD + dir.x * sinD,
    y: up.y * cosD + dir.y * sinD,
    z: up.z * cosD + dir.z * sinD,
  }
  const targetVelVec: Vec3Like = {
    x: right.x * spec.targetVelRight + fwd.x * spec.targetVelForward,
    y: right.y * spec.targetVelRight + fwd.y * spec.targetVelForward,
    z: right.z * spec.targetVelRight + fwd.z * spec.targetVelForward,
  }
  // Project target velocity to be tangent to sphere at targetPos.
  const tvDotP =
    targetVelVec.x * targetPos.x +
    targetVelVec.y * targetPos.y +
    targetVelVec.z * targetPos.z
  const targetVelTangent: Vec3Like = {
    x: targetVelVec.x - tvDotP * targetPos.x,
    y: targetVelVec.y - tvDotP * targetPos.y,
    z: targetVelVec.z - tvDotP * targetPos.z,
  }
  const targetAngVel = cross(targetPos, targetVelTangent)
  const targetOrientation = unitPointToQuaternion(
    targetPos.x,
    targetPos.y,
    targetPos.z
  )

  if (spec.kind === 'rock') {
    const rockSize = spec.rockSize ?? 1
    const rockId = `trial-rock-${spec.id}`
    const value = rockSize === 0 ? 200 : rockSize === 1 ? 100 : 50
    state.rocks.set(rockId, {
      id: rockId,
      orientation: targetOrientation,
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      angularVelocity: targetAngVel,
      size: rockSize,
      value,
    })
  } else {
    const targetShipId = `trial-ship-${spec.id}`
    state.ships.set(targetShipId, {
      id: targetShipId,
      playerId: TARGET_PLAYER_ID,
      orientation: targetOrientation,
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      angularVelocity: targetAngVel,
      yaw: 0,
      alive: true,
      firedAt: null,
    })
    state.players.set(TARGET_PLAYER_ID, {
      ...defaultPlayerState,
      id: TARGET_PLAYER_ID,
      alive: true,
      score: 0,
      roundPoints: 0,
      lives: 0,
      shipId: targetShipId,
      opponent: true,
    })
  }

  const intercept = solveIntercept(
    up,
    shipVelVec,
    fwd,
    targetPos,
    targetVelTangent,
    HOME.radius
  )

  return { game, intercept }
}

export interface TimeTrialResult {
  id: string
  label: string
  hit: boolean
  possible: boolean
  /** Optimal time in seconds (`turnTime + flightTime`). */
  tPerfect: number
  /** Actual time to destroy target in seconds, or `null` if missed. */
  tActual: number | null
  shotsFired: number
  /** `hit ? Math.min(1, tPerfect / tActual) : 0`. */
  efficiency: number
  /** `hit ? 1 / Math.max(1, shotsFired) : 0`. */
  shotEfficiency: number
  leadAngle: number
}

export interface TimeTrialExamResult {
  /** Overall marksmanship score on `0–100`. */
  marksmanship: number
  /** Fraction of trials hit (`0–1`). */
  hitRate: number
  /** Mean time efficiency across all 8 trials (`0–1`). */
  avgEfficiency: number
  /** Mean shot efficiency across all 8 trials (`0–1`). */
  avgShotEfficiency: number
  trials: TimeTrialResult[]
}

/**
 * Run the deterministic 8-trial intercept marksmanship exam for a pilot.
 */
export function runTimeTrialExam(
  createPilot: CreatePilot,
  dtMs: number = DEFAULT_DT_MS
): TimeTrialExamResult {
  const trials: TimeTrialResult[] = []

  for (const spec of TIME_TRIAL_SPECS) {
    const { game, intercept } = buildTrialGame(spec)
    const pilot = createPilot(game)
    const player = game.state.players.get(PLAYER_ID)
    const initialShip = game.state.ships.get(player?.shipId ?? '')
    let lastFiredAt = initialShip?.firedAt
    let shotsFired = 0
    let hit = false
    let tActual: number | null = null

    const hooks: EngineHooks = {
      onScoreChanged: (id, _score, points) => {
        if (id !== PLAYER_ID) return
        if (spec.kind === 'ship' && points !== ARENA_KILL_VALUE) return
        if (!hit) {
          hit = true
          tActual = game.state.now / 1000
        }
      },
    }

    for (let time = 0; time < TRIAL_MAX_MS && player?.alive && !hit;) {
      const pressed = pilot.fly(game.state, PLAYER_ID)
      game.tick({ [PLAYER_ID]: pressed }, dtMs, hooks)
      time += dtMs
      const ship = game.state.ships.get(player.shipId ?? '')
      if (ship?.firedAt !== undefined && ship.firedAt !== lastFiredAt) {
        shotsFired++
        lastFiredAt = ship.firedAt
      }
    }

    const efficiency =
      hit &&
      tActual !== null &&
      tActual > 0 &&
      Number.isFinite(intercept.minTime)
        ? Math.min(1, intercept.minTime / tActual)
        : 0
    const shotEfficiency = hit ? 1 / Math.max(1, shotsFired) : 0

    trials.push({
      id: spec.id,
      label: spec.label,
      hit,
      possible: intercept.possible,
      tPerfect: intercept.minTime,
      tActual,
      shotsFired,
      efficiency,
      shotEfficiency,
      leadAngle: intercept.leadAngle,
    })
  }

  const count = Math.max(1, trials.length)
  const hitRate = trials.filter((t) => t.hit).length / count
  const avgEfficiency = trials.reduce((sum, t) => sum + t.efficiency, 0) / count
  const avgShotEfficiency =
    trials.reduce((sum, t) => sum + t.shotEfficiency, 0) / count
  // Weight time efficiency by sqrt(shotEfficiency) so blind bullet-spraying cannot outscore clean intercepts.
  const marksmanship = clamp(
    (trials.reduce(
      (sum, t) => sum + t.efficiency * Math.sqrt(t.shotEfficiency),
      0
    ) /
      count) *
      100,
    0,
    100
  )

  return {
    marksmanship,
    hitRate,
    avgEfficiency,
    avgShotEfficiency,
    trials,
  }
}
