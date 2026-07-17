import {
  type PlayerInputs,
  RADIUS,
  ROCK_WAVE_SIZES,
} from '@heygrady/hexagonoids-engine'
import { createRNG } from '@neat-evolution/utils'

import type { AgentContext, AgentFn } from '../agents/types.js'
import {
  MEMORY_ACTION_DIAGNOSTICS,
  MEMORY_ROCK_PERCEPTION,
  MEMORY_SEEN_ROCKS,
} from '../agents/types.js'
import { buildRockPerceptionPrecompute } from '../encoding/collectObservations.js'
import { findBucketXYZ } from '../evaluation/icosahedralBuckets.js'
import type { RawMetrics } from '../evaluation/RawMetrics.js'
import { createMetricsCollector } from '../evaluation/RawMetrics.js'
import type {
  SimulationHooks,
  SimulationSnapshot,
} from '../evaluation/simulateGame.js'
import {
  detectTurnConflict,
  normalizeExclusiveTurnInput,
  type TurnInputDiagnostics,
} from '../evaluation/turnInputs.js'
import {
  DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG,
  type SimulationConfig,
} from '../HexagonoidsEnvironmentConfig.js'
import { yawToBearing } from '../utils/sphericalBearing.js'

import { restoreSnapshot } from './restoreSnapshot.js'
import type { ScenarioSnapshot } from './types.js'

const PLAYER_ID = 'player-1'
/**
 * Run a short headless evaluation starting from a restored scenario snapshot.
 *
 * Mirrors `simulateGame` but initializes from `restoreSnapshot()` instead of
 * `createGame()` + `startPlayer()`. Default maxTicks is 120 (caller passes
 * via config).
 */
export function simulateScenario(
  agent: AgentFn,
  scenario: ScenarioSnapshot,
  config: Partial<SimulationConfig>,
  seed: string,
  hooks?: SimulationHooks
): RawMetrics {
  const { maxTicks, dtMs } = {
    ...DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation,
    ...config,
  }

  // 1. Restore game from snapshot
  const engine = restoreSnapshot(scenario, seed)
  const { state, rng } = engine

  // Apply ship jitter and random left/right mirror
  const jitterYaw = config.scenarioJitterYaw ?? 0
  const jitterSpeed = config.scenarioJitterSpeed ?? 0
  const jitterRng = createRNG(seed).derive('jitter')
  const jitterShip = state.ships.values().next().value

  if (jitterShip != null) {
    if (jitterYaw > 0) {
      jitterShip.yaw += (jitterRng.gen() * 2 - 1) * jitterYaw
    }
    if (jitterSpeed > 0) {
      const factor = 1 + (jitterRng.gen() * 2 - 1) * jitterSpeed
      jitterShip.angularVelocity[0] *= factor
      jitterShip.angularVelocity[1] *= factor
      jitterShip.angularVelocity[2] *= factor
    }

    // 50% chance to mirror the scenario left/right relative to the ship.
    // Reflects all rock and bullet positions across the great circle containing
    // the ship's position and forward direction (plane normal = ship's "right"
    // tangent vector). This prevents agents from memorizing turn direction.
    if (jitterRng.genBool()) {
      const cx = jitterShip.position[0]
      const cy = jitterShip.position[1]
      const cz = jitterShip.position[2]

      // Build local basis at ship position (same as perception system)
      const refY = Math.abs(cy) > 0.99 ? 0 : 1
      const refZ = Math.abs(cy) > 0.99 ? 1 : 0
      let eastX = refY * cz - refZ * cy
      let eastY = refZ * cx - 0 * cz
      let eastZ = 0 * cy - refY * cx
      const eastLen = Math.sqrt(eastX * eastX + eastY * eastY + eastZ * eastZ)
      if (eastLen > 1e-9) {
        const inv = 1 / eastLen
        eastX *= inv
        eastY *= inv
        eastZ *= inv
      }
      const northX = eastY * cz - eastZ * cy
      const northY = eastZ * cx - eastX * cz
      const northZ = eastX * cy - eastY * cx

      // Ship's right vector in tangent plane from bearing
      const bearing = yawToBearing(jitterShip.yaw)
      const cosB = Math.cos(bearing)
      const sinB = Math.sin(bearing)
      const rx = -sinB * northX + cosB * eastX
      const ry = -sinB * northY + cosB * eastY
      const rz = -sinB * northZ + cosB * eastZ

      // Reflect positions and velocities across the plane with normal = right
      for (const rock of state.rocks.values()) {
        const p = rock.position
        const d = 2 * (p[0] * rx + p[1] * ry + p[2] * rz)
        p[0] -= d * rx
        p[1] -= d * ry
        p[2] -= d * rz
        const v = rock.angularVelocity
        const vd = 2 * (v[0] * rx + v[1] * ry + v[2] * rz)
        v[0] -= vd * rx
        v[1] -= vd * ry
        v[2] -= vd * rz
      }
      for (const bullet of state.bullets.values()) {
        const p = bullet.position
        const d = 2 * (p[0] * rx + p[1] * ry + p[2] * rz)
        p[0] -= d * rx
        p[1] -= d * ry
        p[2] -= d * rz
        const v = bullet.angularVelocity
        const vd = 2 * (v[0] * rx + v[1] * ry + v[2] * rz)
        v[0] -= vd * rx
        v[1] -= vd * ry
        v[2] -= vd * rz
      }
    }
  }

  // Capture baselines for delta metrics
  const baselineGameTime = state.now
  const baselineScore = scenario.player.score
  const baselineWave = state.wave
  const trackedPlayer = state.players.get(PLAYER_ID)

  // 3. Create metrics collector with bullet cutoff at scenario start time
  const collector = createMetricsCollector(PLAYER_ID, state, state.now)

  // Agent context (persists across ticks)
  const context: AgentContext = {
    rng,
    memory: {},
    spatialQueries: engine,
  }
  const stepInputs: PlayerInputs = {
    [PLAYER_ID]: {
      left: false,
      right: false,
      thrust: false,
      fire: false,
    },
  }

  let hasSeenRock = false
  let distanceTraveled = 0
  let prevX = 0
  let prevY = 0
  let prevZ = 0
  let hasPrev = false
  let lastBucketX = 0
  let lastBucketY = 0
  let lastBucketZ = 0
  let lastBucketIdx = -1
  const visitedBuckets = new Set<number>()
  let prevScore = 0
  let prevLives = trackedPlayer?.lives ?? 0
  let hasPostTickPerception = false

  // 4. Game loop
  let tick = 0
  for (; tick < maxTicks; tick++) {
    if (state.endedAt != null) break

    // Track ship position before step for distance + spatial coverage
    const player = trackedPlayer ?? state.players.get(PLAYER_ID)
    const ship =
      player?.shipId != null ? state.ships.get(player.shipId) : undefined
    if (ship?.alive) {
      const cx = ship.position[0]
      const cy = ship.position[1]
      const cz = ship.position[2]

      // Chord distance on unit sphere (accurate for small deltas between ticks)
      if (hasPrev) {
        const dx = cx - prevX
        const dy = cy - prevY
        const dz = cz - prevZ
        distanceTraveled += Math.sqrt(dx * dx + dy * dy + dz * dz) * RADIUS
      }
      prevX = cx
      prevY = cy
      prevZ = cz
      hasPrev = true

      // Spatial coverage bucket tracking — skip scan when ship hasn't moved far
      const bdx = cx - lastBucketX
      const bdy = cy - lastBucketY
      const bdz = cz - lastBucketZ
      if (lastBucketIdx < 0 || bdx * bdx + bdy * bdy + bdz * bdz > 0.04) {
        lastBucketIdx = findBucketXYZ(cx, cy, cz)
        lastBucketX = cx
        lastBucketY = cy
        lastBucketZ = cz
      }
      visitedBuckets.add(lastBucketIdx)
    } else {
      // Ship dead or missing — reset tracking
      hasPrev = false
    }

    // Track bullet count before step to detect new shots
    const bulletsBefore = state.bullets.size

    const rockPerception = hasPostTickPerception
      ? (context.memory[MEMORY_ROCK_PERCEPTION] as
          | ReturnType<typeof buildRockPerceptionPrecompute>
          | undefined)
      : ship?.alive === true
        ? buildRockPerceptionPrecompute(
            ship.position,
            yawToBearing(ship.yaw),
            engine
          )
        : undefined
    hasPostTickPerception = false
    context.memory[MEMORY_ROCK_PERCEPTION] = rockPerception

    // Get agent inputs
    const rawInputs = agent(state, PLAYER_ID, context)
    const diagnostics = context.memory[MEMORY_ACTION_DIAGNOSTICS] as
      | TurnInputDiagnostics
      | undefined
    const turnConflict =
      diagnostics?.turnConflict === true || detectTurnConflict(rawInputs)
    const turnAmbiguous = diagnostics?.turnAmbiguous === true
    const inputs = normalizeExclusiveTurnInput(rawInputs)
    const simulationSnapshot: SimulationSnapshot | undefined =
      hooks != null
        ? {
            state,
            playerId: PLAYER_ID,
            inputs,
            rawInputs,
            turnConflict,
            turnAmbiguous,
            context,
          }
        : undefined
    if (simulationSnapshot != null) {
      hooks?.onBeforeTick?.(simulationSnapshot)
    }

    // Track action usage per live frame
    collector.addActionFrame(inputs, ship?.alive === true, {
      turnConflict,
      turnAmbiguous,
    })

    // Track rocks in SOI and unique rocks seen
    if (rockPerception != null && rockPerception.rocks.length > 0) {
      const visibleIds: string[] = []
      for (const entry of rockPerception.rocks) {
        if (entry.inVisionRange) {
          visibleIds.push(entry.id)
        }
      }
      if (visibleIds.length > 0) {
        hasSeenRock = true
        collector.addRocksSeen(visibleIds)
        collector.addFrameWithRocksInSOI()
      }
    }

    // Early stop: agent previously saw rocks but now has zero known rocks.
    // Deferred to after the tick so the step agent's act→completeStep cycle
    // finishes before the episode ends.
    let earlyStop = false
    if (hasSeenRock && ship?.alive) {
      const hasVisibleRocks =
        rockPerception != null &&
        rockPerception.rocks.some((r) => r.inVisionRange)
      if (!hasVisibleRocks) {
        const seenRocks = context.memory[MEMORY_SEEN_ROCKS] as
          | Set<string>
          | undefined
        if (seenRocks == null || seenRocks.size === 0) earlyStop = true
      }
    }

    // Record wave before step for transition detection
    const waveBefore = state.wave

    // Step the simulation
    stepInputs[PLAYER_ID] = inputs
    engine.tick(stepInputs, dtMs, collector.hooks)

    // Detect wave transition and track large rocks spawned
    if (state.wave > waveBefore) {
      const waveIndex = Math.min(state.wave, ROCK_WAVE_SIZES.length - 1)
      collector.addLargeRocksSpawned(ROCK_WAVE_SIZES[waveIndex] ?? 4)
    }

    // Track new bullets fired
    const newBullets = state.bullets.size - bulletsBefore
    if (newBullets > 0) {
      collector.addShotsFired(newBullets)
    }

    // Compute tick deltas for hooks
    const livePlayer = trackedPlayer ?? state.players.get(PLAYER_ID)
    const liveShip =
      livePlayer?.shipId != null
        ? state.ships.get(livePlayer.shipId)
        : undefined
    const scoreNow = (livePlayer?.score ?? 0) - baselineScore
    const scoreDelta = scoreNow - prevScore
    prevScore = scoreNow
    const livesNow = livePlayer?.lives ?? prevLives
    const lifeDelta = livesNow - prevLives
    prevLives = livesNow
    const waveChanged = state.wave > waveBefore

    const terminated =
      livesNow <= 0 || (state.endedAt != null && livePlayer?.alive === false)
    const truncated =
      earlyStop || tick >= maxTicks - 1 || state.wave > baselineWave + 1

    const tickRocks = collector.getTickRocksDestroyed()

    if (hooks?.onAfterTick != null && simulationSnapshot != null) {
      context.memory[MEMORY_ROCK_PERCEPTION] =
        liveShip?.alive === true
          ? buildRockPerceptionPrecompute(
              liveShip.position,
              yawToBearing(liveShip.yaw),
              engine
            )
          : undefined
      hasPostTickPerception = true
      hooks.onAfterTick(
        {
          tick,
          scoreDelta,
          lifeDelta,
          rocksDestroyed: tickRocks,
          waveChanged,
          newBullets,
          shipAlive: liveShip?.alive === true,
          terminated,
          truncated,
          thrustActive: inputs.thrust,
        },
        simulationSnapshot
      )
    }

    if (terminated || truncated) {
      tick += 1
      break
    }
  }

  // Final distance update
  const player = trackedPlayer ?? state.players.get(PLAYER_ID)
  const ship =
    player?.shipId != null ? state.ships.get(player.shipId) : undefined
  if (ship?.alive && hasPrev) {
    const dx = ship.position[0] - prevX
    const dy = ship.position[1] - prevY
    const dz = ship.position[2] - prevZ
    distanceTraveled += Math.sqrt(dx * dx + dy * dy + dz * dz) * RADIUS
  }

  // 7. Return collected metrics
  collector.setUniqueCellsVisited(visitedBuckets.size)

  return collector.getMetrics({
    score:
      (player?.score ?? 0) - baselineScore - collector.getPreScenarioScore(),
    livesRemaining: player?.lives ?? 0,
    timeAlive: state.now - baselineGameTime,
    distanceTraveled,
    wavesSpawned: state.wave - baselineWave,
    elapsedTicks: tick,
  })
}
