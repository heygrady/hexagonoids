import {
  DEFAULT_TRAINING_METHOD,
  SUPPORTED_ALGORITHMS,
} from '@heygrady/hexagonoids-demo'
import { MAX_DELTA } from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import {
  type AgentContext,
  createNeatAgent,
} from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'
import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { onCleanup, onSettled } from 'solid-js'
import { useScene } from '../../solid-babylon/hooks/useScene'
import { DEFAULT_PLAYER_ID } from '../constants'
import { moveCameraToShip } from '../ship/moveCameraToShip'
import { useAppMode } from './AppModeProvider'
import {
  OBSERVE_MAX_GENERATIONS,
  OBSERVE_SEED,
  OBSERVE_WINDOW_MS,
} from './constants'
import {
  createObserveTrainingAdapter,
  organismToExecutor,
} from './training/createObserveTrainingAdapter'

/** Trains agents from nothing, and lets the best one of the newest generation fly. */
export function ObserveController() {
  const scene = useScene()
  const engine = useGameState()
  const {
    setObserveTrainingGeneration,
    setObserveTrainingElapsedSeconds,
    setObserveRunningGeneration,
    setObserveRunningFitness,
    setObserveSummary,
  } = useAppMode()

  let disposed = false
  let shouldTick = true
  let currentExecutor: StaticExecutor | null = null
  let currentGeneration: number | null = null
  let currentRunBoundaryPassed = false
  let currentRunDeadlineAt = 0
  let latestAvailable: {
    generation: number
    fitness: number
    organism: Champion
  } | null = null
  let trainingTargetGeneration = 1
  let waitingStartedAt = performance.now()
  let bestFitness = Number.NEGATIVE_INFINITY
  let bestGeneration = 0
  let trainingCompleted = false
  let generationEvents = 0
  let generationSwitches = 0
  let skippedGenerations = 0
  let totalWaitMs = 0
  let waitCount = 0
  let summaryShown = false
  let latestConsumed = false
  let replayCounter = 0

  const aiContext: AgentContext = {
    rng: createRNG(`${OBSERVE_SEED}:agent`),
    memory: {},
    executor: undefined,
    spatialQueries: engine,
  }

  const adapter = createObserveTrainingAdapter()

  const searchParams = new URLSearchParams(window.location.search)

  let observeMethod: AlgorithmName = DEFAULT_TRAINING_METHOD
  const requestedMethod = searchParams.get('method')
  if (
    requestedMethod != null &&
    SUPPORTED_ALGORITHMS.includes(requestedMethod as AlgorithmName)
  ) {
    observeMethod = requestedMethod as AlgorithmName
  } else if (requestedMethod != null) {
    console.warn(
      `[OBSERVE] Unsupported method "${requestedMethod}", using ${observeMethod}`
    )
  }

  const observeAgent = createNeatAgent()

  const agentMode = searchParams.get('agent') === 'best' ? 'best' : 'hero'

  // Parse iterations override from URL
  const iterationsParam = searchParams.get('iterations')
  const iterationsOverride =
    iterationsParam != null ? parseInt(iterationsParam, 10) : NaN
  const observeMaxGenerations =
    !Number.isNaN(iterationsOverride) && iterationsOverride > 0
      ? iterationsOverride
      : OBSERVE_MAX_GENERATIONS

  console.log(
    `[OBSERVE] method=${observeMethod}, ` +
      `agent=${agentMode}, maxGenerations=${observeMaxGenerations}`
  )

  const startWaiting = (generationTarget: number, forceReset = false) => {
    const normalizedTarget = Math.max(1, generationTarget)
    if (
      forceReset ||
      trainingTargetGeneration !== normalizedTarget ||
      currentExecutor != null
    ) {
      trainingTargetGeneration = normalizedTarget
      waitingStartedAt = performance.now()
      setObserveTrainingElapsedSeconds(0)
    }
    setObserveTrainingGeneration(trainingTargetGeneration)
  }

  const stopRunning = () => {
    currentExecutor = null
    currentGeneration = null
    currentRunBoundaryPassed = false
    aiContext.executor = undefined
    aiContext.memory = {}
    setObserveRunningGeneration(null)
    setObserveRunningFitness(null)
  }

  const maybeShowSummary = () => {
    if (!trainingCompleted || currentExecutor != null || summaryShown) return
    summaryShown = true
    const averageWaitMs =
      waitCount > 0 ? Math.round(totalWaitMs / waitCount) : 0
    console.log(
      `[OBSERVE] completed generations=${observeMaxGenerations} bestGen=${bestGeneration} ` +
        `bestFitness=${Number.isFinite(bestFitness) ? bestFitness.toFixed(0) : '0'} ` +
        `events=${generationEvents} switches=${generationSwitches} skipped=${skippedGenerations} ` +
        `avgWaitMs=${averageWaitMs}`
    )
    setObserveSummary({
      generations: observeMaxGenerations,
      bestGeneration,
      bestFitness: Number.isFinite(bestFitness) ? bestFitness : 0,
    })
  }

  const startGeneration = (
    generation: number,
    fitness: number,
    organism: Champion
  ) => {
    if (disposed) return
    let executor: StaticExecutor
    try {
      executor = organismToExecutor(observeMethod, organism)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to create executor'
      console.error(`[OBSERVE] generation=${generation} skipped: ${message}`)
      return
    }

    const previousGeneration = currentGeneration
    if (previousGeneration != null && generation > previousGeneration + 1) {
      skippedGenerations += generation - previousGeneration - 1
    }
    generationSwitches++

    if (currentExecutor == null) {
      waitCount++
      totalWaitMs += performance.now() - waitingStartedAt
    }

    currentExecutor = executor
    currentGeneration = generation
    latestConsumed = true
    const now = performance.now()
    currentRunDeadlineAt = now + OBSERVE_WINDOW_MS
    currentRunBoundaryPassed = false
    summaryShown = false
    shouldTick = true
    setObserveSummary(null)

    aiContext.executor = executor
    aiContext.memory = {}
    replayCounter++
    const gameSeed = `${OBSERVE_SEED}:g${generation}:r${replayCounter}`
    aiContext.rng = createRNG(`${gameSeed}:agent`)

    engine.reseed(gameSeed, DEFAULT_PLAYER_ID)
    moveCameraToShip(scene, engine.state, DEFAULT_PLAYER_ID)
    setObserveRunningGeneration(generation)
    setObserveRunningFitness(fitness)
    console.log(
      `[OBSERVE] switch generation=${generation} fitness=${fitness.toFixed(0)} ` +
        `switches=${generationSwitches} skipped=${skippedGenerations}`
    )
  }

  const trySwitchToLatest = (reason: 'startup' | 'boundary' | 'gameover') => {
    if (latestAvailable == null) return false
    if (agentMode === 'best') {
      // Best mode: switch only when there's a new unconsumed all-time best
      if (latestConsumed) return false
    } else {
      // Hero mode: only switch to newer generations
      if (
        currentGeneration != null &&
        latestAvailable.generation <= currentGeneration
      ) {
        return false
      }
    }
    console.log(
      `[OBSERVE] switch reason=${reason} latest=${latestAvailable.generation}`
    )
    startGeneration(
      latestAvailable.generation,
      latestAvailable.fitness,
      latestAvailable.organism
    )
    return true
  }

  const unbindBest = adapter.onGenerationBest((evt) => {
    if (disposed) return
    generationEvents++
    if (evt.fitness > bestFitness) {
      bestFitness = evt.fitness
      bestGeneration = evt.generation
    }

    if (agentMode === 'best') {
      // Best mode: only update when fitness is a new all-time best
      if (latestAvailable == null || evt.fitness > latestAvailable.fitness) {
        latestAvailable = {
          generation: evt.generation,
          fitness: evt.fitness,
          organism: evt.organism,
        }
        latestConsumed = false
      }
    } else {
      // Hero mode: always take the latest generation's best
      if (
        latestAvailable == null ||
        evt.generation >= latestAvailable.generation
      ) {
        latestAvailable = {
          generation: evt.generation,
          fitness: evt.fitness,
          organism: evt.organism,
        }
      }
    }

    if (currentExecutor == null) {
      trySwitchToLatest('startup')
      return
    }
    if (currentRunBoundaryPassed) {
      trySwitchToLatest('boundary')
    }
  })

  const unbindStatus = adapter.onStatus((evt) => {
    if (disposed) return
    startWaiting(evt.generationTarget)
    if (evt.phase === 'completed') {
      trainingCompleted = true
      maybeShowSummary()
      return
    }
    if (evt.phase === 'error' && evt.message != null) {
      console.error(`[OBSERVE] training error: ${evt.message}`)
    }
  })

  // The training reports its state as soon as it starts, and no signal may change while the component is being made.
  onSettled(() => {
    void adapter.start({
      method: observeMethod,
      generations: observeMaxGenerations,
      seed: OBSERVE_SEED,
    })
  })

  const beforeRender = scene.onBeforeRenderObservable.add(() => {
    if (disposed) return
    if (currentExecutor == null) {
      const elapsedSeconds = Math.floor(
        (performance.now() - waitingStartedAt) / 1000
      )
      setObserveTrainingElapsedSeconds(elapsedSeconds)
      maybeShowSummary()
      return
    }
    if (!shouldTick) return

    const dtMs = Math.min(scene.getEngine().getDeltaTime(), MAX_DELTA)
    aiContext.executor = currentExecutor
    const aiInput = observeAgent(engine.state, DEFAULT_PLAYER_ID, aiContext)
    engine.tick({ [DEFAULT_PLAYER_ID]: aiInput }, dtMs)

    if (
      !currentRunBoundaryPassed &&
      performance.now() >= currentRunDeadlineAt
    ) {
      currentRunBoundaryPassed = true
      if (trySwitchToLatest('boundary')) return
    }

    const ended = engine.state.endedAt != null
    if (!ended) return

    if (trySwitchToLatest('gameover')) return

    // In best mode, replay the current best organism on game over
    if (agentMode === 'best' && latestAvailable != null) {
      startGeneration(
        latestAvailable.generation,
        latestAvailable.fitness,
        latestAvailable.organism
      )
      return
    }

    const nextTarget =
      currentGeneration != null
        ? currentGeneration + 1
        : trainingTargetGeneration
    stopRunning()
    startWaiting(nextTarget, true)
    maybeShowSummary()
  })

  onCleanup(() => {
    disposed = true
    shouldTick = false
    scene.onBeforeRenderObservable.remove(beforeRender)
    unbindBest()
    unbindStatus()
    void adapter.stop()
  })

  return null
}
