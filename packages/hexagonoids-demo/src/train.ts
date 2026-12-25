import { join } from 'node:path'
import { Worker } from 'node:worker_threads'

import {
  doNothingAgent,
  type FitnessWeights,
  type GateConfig,
  type RawMetrics,
  randomAgent,
  type ScenarioSnapshot,
} from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

import { DEFAULT_TRAINING_METHOD } from './algorithmSettings.js'
import { createTraining, DEFAULT_BASE_SEED } from './createTraining.js'
import { summarizeBaselineAgent } from './evaluation/baselines.js'
import { mean, median } from './evaluation/metrics.js'
import { generationSeedPack } from './evaluation/seedSchedule.js'
import { packageRoot } from './packageRoot.js'
import {
  appendGenerationLog,
  resolveGenerationsLogPath,
} from './persistence/appendGenerationLog.js'
import { generationGenomePath, saveGenome } from './persistence/saveGenome.js'

const toRunConfig = (options: TrainOptions) => {
  return {
    method: options.method ?? DEFAULT_TRAINING_METHOD,
    populationSize: options.populationSize ?? 100,
    iterations: options.iterations ?? 50,
    secondsLimit: options.secondsLimit ?? 900,
    earlyStopPatience: options.earlyStopPatience ?? 18,
    evaluationSeedsPerOrganism: options.evaluationSeedsPerOrganism ?? 1,
    maxTicks: options.maxTicks ?? 1024,
    dtMs: options.dtMs ?? 33,
    useFastThrust: options.useFastThrust ?? true,
    baseSeed: options.baseSeed ?? DEFAULT_BASE_SEED,
    outputDir: options.outputDir ?? packageRoot,
    baselineOnly: options.baselineOnly ?? false,
    logInterval: options.logInterval ?? 10,
    scenarioMode: options.scenarioMode ?? false,
    scenariosPerOrganism: options.scenariosPerOrganism ?? 64,
    scenarioMaxTicks: options.scenarioMaxTicks ?? 32,
  }
}

export interface TrainOptions {
  profilePath?: string | undefined
  method?: AlgorithmName | undefined
  baselineOnly?: boolean | undefined
  populationSize?: number | undefined
  iterations?: number | undefined
  secondsLimit?: number | undefined
  earlyStopPatience?: number | undefined
  evaluationSeedsPerOrganism?: number | undefined
  baseSeed?: string | undefined
  maxTicks?: number | undefined
  dtMs?: number | undefined
  useFastThrust?: boolean | undefined
  outputDir?: string | undefined
  logInterval?: number | undefined
  threadCount?: number | undefined
  workerCpuProfiles?: boolean | undefined
  workerCpuProfileDir?: string | undefined
  scenarioMode?: boolean | undefined
  scenariosPerOrganism?: number | undefined
  scenarioMaxTicks?: number | undefined
  curriculumEnabled?: boolean | undefined
  curriculumCount?: number | undefined
  curriculumWeight?: number | undefined
  fitnessWeights?: FitnessWeights | undefined
  gateConfig?: Partial<GateConfig> | undefined
  scenarioWeight?: number | undefined
  fullGameWeight?: number | undefined
  scenarioSeedsPerOrganism?: number | undefined
  fullGameSeedsPerOrganism?: number | undefined
}

export interface BaselineRunResult {
  mode: 'baseline'
  method: AlgorithmName
  seeds: string[]
  scores: Array<{
    name: string
    meanFitness: number
    metrics: RawMetrics
  }>
}

export interface TrainingRunResult {
  mode: 'training'
  method: AlgorithmName
  bestFitness: number
  populationFitnessMean: number
  populationFitnessMedian: number
  best: Champion
  bestFilePath: string
  generationsLogPath: string
  genomesDir: string
}

export type TrainResult = BaselineRunResult | TrainingRunResult

export async function train(options: TrainOptions = {}): Promise<TrainResult> {
  const config = toRunConfig(options)
  const method = config.method

  if (config.baselineOnly) {
    const seedPack = generationSeedPack(
      0,
      config.evaluationSeedsPerOrganism,
      config.baseSeed
    )
    const simulation = {
      maxTicks: config.maxTicks,
      dtMs: config.dtMs,
      useFastThrust: config.useFastThrust,
    }

    const scores = [
      summarizeBaselineAgent(
        'doNothingAgent',
        doNothingAgent,
        seedPack,
        simulation
      ),
      summarizeBaselineAgent('randomAgent', randomAgent, seedPack, simulation),
    ]

    const result: BaselineRunResult = {
      mode: 'baseline',
      method,
      seeds: seedPack,
      scores,
    }

    return result
  }

  let scenarioBank: ScenarioSnapshot[] | undefined
  if (config.scenarioMode) {
    const { loadScenarioBank } = await import('./data/scenarios.js')
    scenarioBank = await loadScenarioBank()
    if (scenarioBank.length === 0) {
      throw new Error(
        'Scenario mode enabled but no scenarios found. Run: yarn workspace @heygrady/hexagonoids-demo demo scenarios'
      )
    }
    console.log(
      `Scenario mode: ${scenarioBank.length} scenarios loaded, ${config.scenariosPerOrganism} per organism, ${config.scenarioMaxTicks} max ticks each`
    )
  }

  // Node writes the profiles itself, when each worker ends.
  const profileDir =
    options.workerCpuProfileDir ?? join(config.outputDir, 'worker-cpu-profiles')
  const execArgv = options.workerCpuProfiles
    ? ['--cpu-prof', `--cpu-prof-dir=${profileDir}`]
    : []

  let populationFitness: number[] = []
  const session = createTraining({
    profile: { ...options, ...config },
    scenarioBank,
    seed: config.baseSeed,
    createWorker: () =>
      new Worker(new URL('./train.worker.js', import.meta.url), { execArgv }),
    ...(options.threadCount != null && { threads: options.threadCount }),
    onGeneration: async ({ number, champion, best, species, elapsedMs }) => {
      populationFitness = Array.from(
        session.population?.organismValues() ?? [],
        ({ fitness }) => fitness ?? 0
      )
      if (number % config.logInterval === 0) {
        console.log(
          `Generation ${number}: fitness ${champion.fitness.toFixed(4)}, best ${best.fitness.toFixed(4)}, ${species} species, ${(elapsedMs / 1000).toFixed(1)}s`
        )
      }
      await appendGenerationLog(
        {
          generation: number,
          method,
          bestFitness: champion.fitness,
          seeds: generationSeedPack(
            number,
            config.evaluationSeedsPerOrganism,
            config.baseSeed
          ),
          seedsPerOrganism: config.evaluationSeedsPerOrganism,
          baseSeed: config.baseSeed,
          elapsedMs,
          timestamp: new Date().toISOString(),
        },
        config.outputDir
      )
      await saveGenome(generationGenomePath(config.outputDir, number), champion)
    },
  })

  await session.evolve({
    generations: config.iterations,
    secondsLimit: config.secondsLimit,
    patience: config.earlyStopPatience,
  })
  const best = session.checkpoint?.best
  if (best == null) {
    throw new Error('No generation finished')
  }
  const bestFilePath = join(config.outputDir, `best-${method}.json`)
  await saveGenome(bestFilePath, best)

  return {
    mode: 'training',
    method,
    bestFitness: best.fitness,
    populationFitnessMean: mean(populationFitness),
    populationFitnessMedian: median(populationFitness),
    best,
    bestFilePath,
    generationsLogPath: resolveGenerationsLogPath(config.outputDir),
    genomesDir: join(config.outputDir, 'genomes'),
  }
}
