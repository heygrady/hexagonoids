import {
  createGame,
  type GameState,
  type PlayerInputState,
  type PlayerInputs,
  RADIUS,
  ROCK_WAVE_SIZES,
  startPlayer,
} from '@heygrady/hexagonoids-engine'

import type { AgentContext, AgentFn } from '../agents/types.js'
import {
  MEMORY_ACTION_DIAGNOSTICS,
  MEMORY_ROCK_PERCEPTION,
} from '../agents/types.js'
import { buildRockPerceptionPrecompute } from '../encoding/collectObservations.js'
import {
  DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG,
  type SimulationConfig,
} from '../HexagonoidsEnvironmentConfig.js'
import { yawToBearing } from '../utils/sphericalBearing.js'

import { findBucketXYZ } from './icosahedralBuckets.js'
import type { RawMetrics } from './RawMetrics.js'
import { createMetricsCollector } from './RawMetrics.js'
import {
  detectTurnConflict,
  normalizeExclusiveTurnInput,
  type TurnInputDiagnostics,
} from './turnInputs.js'

export interface RewardConfig {
  survivalReward: number
  /** Legacy per-tick reward while thrust is active. Prefer engagement/progress shaping. */
  thrustReward: number
  /**
   * PBRS-style coefficient for target-access improvement.
   * Exposed as the stable `engagement` reward slot in breakdowns.
   */
  engagementReward: number
  /**
   * PBRS-style coefficient for encounter-control improvement.
   * Exposed as the stable `progress` reward slot in breakdowns.
   */
  progressReward: number
  /** Soft behavior-cost coefficient for rolling gate shortfall. */
  actionBandCost: number
  /** Penalty when both left and right are requested in the same tick. */
  turnConflictPenalty: number
  scoreScale: number
  shotPenalty: number
  deathPenalty: number
  rockReward: number
  /** Fire-time reward coefficient for bullet intercept quality (0 = disabled). */
  bulletAimReward: number
  /** Multiplier for aimed-but-out-of-range bullets (0–1). */
  bulletAimOutOfRangeScale: number
  /** Penalty for bullets fired at nothing — applied when closest approach exceeds large rock radius (0 = disabled). */
  bulletMissDemerit: number
}

export const DEFAULT_REWARD_CONFIG: RewardConfig = {
  survivalReward: 0.002,
  thrustReward: 0,
  engagementReward: 0.01,
  progressReward: 0.05,
  actionBandCost: 0.006,
  turnConflictPenalty: 0.003,
  scoreScale: 0,
  shotPenalty: 0.001,
  deathPenalty: -0.5,
  rockReward: 1,
  bulletAimReward: 0,
  bulletAimOutOfRangeScale: 0.1,
  bulletMissDemerit: 0,
}

export const SHAPING_TERM_SEMANTICS = {
  engagement: 'targetAccess',
  progress: 'encounterControl',
} as const

export interface TickDeltas {
  tick: number
  scoreDelta: number
  lifeDelta: number
  rocksDestroyed: number
  waveChanged: boolean
  newBullets: number
  shipAlive: boolean
  terminated: boolean
  truncated: boolean
  thrustActive: boolean
}

export interface SimulationSnapshot {
  state: GameState
  playerId: string
  inputs: {
    left: boolean
    right: boolean
    thrust: boolean
    fire: boolean
  }
  rawInputs: {
    left: boolean
    right: boolean
    thrust: boolean
    fire: boolean
  }
  turnConflict: boolean
  turnAmbiguous: boolean
  context: AgentContext
}

export interface SimulationHooks {
  onBeforeTick?(snapshot: SimulationSnapshot): void
  onAfterTick?(deltas: TickDeltas, snapshot: SimulationSnapshot): void
}

export type RewardMode = 'scenarios' | 'fullGame' | 'curriculum'

const PLAYER_ID = 'player-1'
/**
 * Run a full headless game with any AgentFn and return RawMetrics.
 *
 * Loop: createGame -> startPlayer -> loop(agent -> step) -> collect metrics.
 * Ends when tick >= maxTicks or state.endedAt !== null.
 */
export function simulateGame(
  agent: AgentFn,
  config: Partial<SimulationConfig>,
  seed: string,
  hooks?: SimulationHooks
): RawMetrics {
  const { maxTicks, dtMs } = {
    ...DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation,
    ...config,
  }

  // 1. Create game
  const engine = createGame({ seed })
  const { state, rng } = engine

  // 2. Start player
  startPlayer(state, PLAYER_ID, rng)
  const trackedPlayer = state.players.get(PLAYER_ID)

  // 3. Create metrics collector
  const collector = createMetricsCollector(PLAYER_ID)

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
  let prevScore = trackedPlayer?.score ?? 0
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
    const inputs: PlayerInputState = normalizeExclusiveTurnInput(rawInputs)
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
        collector.addRocksSeen(visibleIds)
        collector.addFrameWithRocksInSOI()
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
    const scoreNow = livePlayer?.score ?? prevScore
    const scoreDelta = scoreNow - prevScore
    prevScore = scoreNow
    const livesNow = livePlayer?.lives ?? prevLives
    const lifeDelta = livesNow - prevLives
    prevLives = livesNow
    const waveChanged = state.wave > waveBefore

    const terminated =
      livesNow <= 0 || (state.endedAt != null && livePlayer?.alive === false)
    const truncated = tick >= maxTicks - 1

    // Get rocks destroyed this tick (resets counter)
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
    score: player?.score ?? 0,
    livesRemaining: player?.lives ?? 0,
    timeAlive: state.now,
    distanceTraveled,
    wavesSpawned: state.wave,
    elapsedTicks: tick,
  })
}
