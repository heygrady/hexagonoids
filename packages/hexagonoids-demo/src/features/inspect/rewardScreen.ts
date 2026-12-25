import {
  DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG,
  type GauntletBreakdown,
  type HexagonoidsMetricMap,
  METRIC_GAUNTLET_BREAKDOWN,
  type RewardConfig,
  SHAPING_TERM_SEMANTICS,
} from '@heygrady/hexagonoids-environment'
import { createMemoryMetricSink } from '@neat-evolution/telemetry'
import {
  buildRewardCandidateSpecs,
  formatSearchSurfaceLabel,
  type MaterializedRewardSearchCandidate,
  materializeRewardCandidates,
  type SearchArtifactBundle,
  type SearchExperimentContext,
  type SearchScreenPolicy,
  type SearchValidationPolicy,
  selectRewardCandidates,
} from '../search/index.js'
import type { TrainOptions } from '../training/train.js'
import { train } from '../training/train.js'
import { pearsonCorrelation } from './rewardAlignment.js'

type ScreenRlMode = 'a2c' | 'ppo'
type ActiveRlMode = NonNullable<TrainOptions['rlMode']>

export interface RewardScreenOptions {
  seed: string
  method: string
  policy: SearchScreenPolicy
  experiment: SearchExperimentContext
  baseRewardConfig: RewardConfig
}

export interface RewardValidationOptions {
  seed: string
  method: string
  policy: SearchValidationPolicy
  candidateLabels?: string[] | undefined
  experiment: SearchExperimentContext
  baseRewardConfig: RewardConfig
}

interface GenerationStats {
  rawCorrelation: number
  fitCorrelation: number
  topRewardGate: number
  topRewardRaw: number
  topRewardFitness: number
}

interface TrainingSummary {
  bestFitness: number
  populationMean: number | null
  generations: GenerationStats[]
}

interface RlScreenSummary {
  bestDelta: number
  meanDelta: number | null
  meanRawCorrelation: number
  meanFitCorrelation: number
  topRewardGate: number
}

export interface ScreenCandidateSummary {
  candidate: MaterializedRewardSearchCandidate
  inspect: ReturnType<typeof summarizeStats>
  a2c: RlScreenSummary
  ppo: RlScreenSummary
  score: number
}

export interface RewardScreenEvaluationResult {
  candidates: ScreenCandidateSummary[]
}

interface AggregateValidation {
  bestDeltaMean: number
  meanDeltaMean: number | null
  rawCorrelationMean: number
  fitCorrelationMean: number
  topRewardGateMean: number
}

export interface RewardValidationCandidateResult {
  candidate: MaterializedRewardSearchCandidate
  a2c: AggregateValidation
  ppo: AggregateValidation
  score: number
}

export interface RewardValidationEvaluationResult {
  candidates: RewardValidationCandidateResult[]
  shortlistedCandidates?: MaterializedRewardSearchCandidate[] | undefined
  shortlistSummaries?: ScreenCandidateSummary[] | undefined
  bestCandidate?: RewardValidationCandidateResult | undefined
}

export interface RewardScreenArtifactConfig {
  kind: 'reward-screen'
  surface: SearchExperimentContext['surface']
  profile: {
    name: string
    label: string
  }
  method: string
  seed: string
  policy: SearchScreenPolicy
}

export interface RewardValidationArtifactConfig {
  kind: 'reward-validation'
  surface: SearchExperimentContext['surface']
  profile: {
    name: string
    label: string
  }
  method: string
  seed: string
  policy: SearchValidationPolicy
  candidateLabels?: string[] | undefined
}

function fmtNum(n: number, decimals = 3): string {
  return n.toFixed(decimals)
}

function rewardConfigSummary(config: RewardConfig): string {
  return [
    `kill=${config.rockReward}`,
    `death=${config.deathPenalty}`,
    `survival=${config.survivalReward}`,
    `engagement(${SHAPING_TERM_SEMANTICS.engagement})=${config.engagementReward}`,
    `progress(${SHAPING_TERM_SEMANTICS.progress})=${config.progressReward}`,
    `actionBand=${config.actionBandCost}`,
    `turnConflict=${config.turnConflictPenalty}`,
    `shotPenalty=${config.shotPenalty}`,
  ].join(' ')
}

function generationStats(breakdowns: GauntletBreakdown[]): GenerationStats {
  const totalRewards = breakdowns.map((b) => b.rewardBreakdown.total)
  const raws = breakdowns.map((b) => b.blendedFitnessRaw)
  const fits = breakdowns.map((b) => b.fitness)
  const topReward = [...breakdowns].sort(
    (a, b) => b.rewardBreakdown.total - a.rewardBreakdown.total
  )[0]
  if (topReward == null) {
    return {
      rawCorrelation: 0,
      fitCorrelation: 0,
      topRewardGate: 0,
      topRewardRaw: 0,
      topRewardFitness: 0,
    }
  }
  return {
    rawCorrelation: pearsonCorrelation(raws, totalRewards),
    fitCorrelation: pearsonCorrelation(fits, totalRewards),
    topRewardGate: topReward.gates.combined,
    topRewardRaw: topReward.blendedFitnessRaw,
    topRewardFitness: topReward.fitness,
  }
}

function summarizeStats(stats: GenerationStats[]): {
  meanRawCorrelation: number
  meanFitCorrelation: number
  finalTopRewardGate: number
  finalTopRewardRaw: number
  finalTopRewardFitness: number
} {
  if (stats.length === 0) {
    return {
      meanRawCorrelation: 0,
      meanFitCorrelation: 0,
      finalTopRewardGate: 0,
      finalTopRewardRaw: 0,
      finalTopRewardFitness: 0,
    }
  }
  const last = stats[stats.length - 1] as GenerationStats
  return {
    meanRawCorrelation:
      stats.reduce((sum, s) => sum + s.rawCorrelation, 0) / stats.length,
    meanFitCorrelation:
      stats.reduce((sum, s) => sum + s.fitCorrelation, 0) / stats.length,
    finalTopRewardGate: last.topRewardGate,
    finalTopRewardRaw: last.topRewardRaw,
    finalTopRewardFitness: last.topRewardFitness,
  }
}

async function runTrainingSummary({
  method,
  seed,
  rewardConfig,
  options,
  iterations,
  populationSize,
  rlMode,
}: {
  method: string
  seed: string
  rewardConfig: RewardConfig
  options: Partial<TrainOptions>
  iterations: number
  populationSize: number
  rlMode: ActiveRlMode
}): Promise<TrainingSummary> {
  const recorder = createMemoryMetricSink<HexagonoidsMetricMap>([
    METRIC_GAUNTLET_BREAKDOWN,
  ])
  const generationSummaries: GenerationStats[] = []

  const result = await train({
    ...options,
    method: method as 'HyperNEAT',
    populationSize,
    iterations,
    baseSeed: seed,
    logInterval: 0,
    scenariosPerOrganism: options.scenariosPerOrganism ?? 128,
    scenarioMaxTicks: options.scenarioMaxTicks ?? 64,
    maxTicks: options.maxTicks ?? 2048,
    dtMs:
      options.dtMs ?? DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.dtMs,
    curriculumCount: options.curriculumCount ?? 48,
    scenarioWeight: options.scenarioWeight ?? 0.3,
    fullGameWeight: options.fullGameWeight ?? 0.4,
    curriculumWeight: options.curriculumWeight ?? 0.3,
    fullGameSeedsPerOrganism: options.fullGameSeedsPerOrganism ?? 2,
    fitnessWeights: options.fitnessWeights,
    gateConfig: options.gateConfig,
    behavioralGateConfig: options.behavioralGateConfig,
    earlyStopPatience: iterations + 1,
    secondsLimit: 0,
    rlMode,
    rlRewardRock: rewardConfig.rockReward,
    rlRewardDeath: rewardConfig.deathPenalty,
    rlRewardSurvival: rewardConfig.survivalReward,
    rlRewardEngagement: rewardConfig.engagementReward,
    rlRewardProgress: rewardConfig.progressReward,
    rlRewardActionBand: rewardConfig.actionBandCost,
    rlRewardTurnConflict: rewardConfig.turnConflictPenalty,
    rlRewardScoreScale: rewardConfig.scoreScale,
    rlRewardShotPenalty: rewardConfig.shotPenalty,
    rlRewardBulletAim: rewardConfig.bulletAimReward,
    rlRewardBulletAimOutOfRange: rewardConfig.bulletAimOutOfRangeScale,
    rlRewardBulletMissDemerit: rewardConfig.bulletMissDemerit,
    rlRewardThrust: rewardConfig.thrustReward,
    telemetry: recorder,
    afterEvaluate: () => {
      const allBreakdowns = recorder.get(METRIC_GAUNTLET_BREAKDOWN)
      const genBreakdowns = allBreakdowns.slice(
        Math.max(0, allBreakdowns.length - populationSize)
      )
      if (genBreakdowns.length > 0) {
        generationSummaries.push(generationStats(genBreakdowns))
      }
    },
  })

  if (result.mode !== 'training') {
    throw new Error('Expected training result during reward screening.')
  }

  return {
    bestFitness: result.bestFitness,
    populationMean: result.populationFitnessMean,
    generations: generationSummaries,
  }
}

function printInspectSummary(
  label: string,
  stats: ReturnType<typeof summarizeStats>
): void {
  console.log(
    `  inspect ${label}: meanRawCorr=${fmtNum(stats.meanRawCorrelation)} meanFitCorr=${fmtNum(stats.meanFitCorrelation)} topRewardGate=${fmtNum(stats.finalTopRewardGate)} topRewardRaw=${fmtNum(stats.finalTopRewardRaw)} topRewardFit=${fmtNum(stats.finalTopRewardFitness)}`
  )
}

function formatScreenCandidateSummaryLine(
  summary: ScreenCandidateSummary
): string {
  return [
    `inspectFitCorr=${fmtNum(summary.inspect.meanFitCorrelation)}`,
    `topRewardGate=${fmtNum(summary.inspect.finalTopRewardGate)}`,
    `a2cBestDelta=${fmtNum(summary.a2c.bestDelta)}`,
    `ppoBestDelta=${fmtNum(summary.ppo.bestDelta)}`,
    `score=${fmtNum(summary.score)}`,
  ].join(' ')
}

function summarizeRlScreen(
  rl: TrainingSummary,
  vanilla: TrainingSummary
): RlScreenSummary {
  const rlStats = summarizeStats(rl.generations)
  return {
    bestDelta: rl.bestFitness - vanilla.bestFitness,
    meanDelta:
      rl.populationMean != null && vanilla.populationMean != null
        ? rl.populationMean - vanilla.populationMean
        : null,
    meanRawCorrelation: rlStats.meanRawCorrelation,
    meanFitCorrelation: rlStats.meanFitCorrelation,
    topRewardGate: rlStats.finalTopRewardGate,
  }
}

function scoreScreenCandidate(summary: ScreenCandidateSummary): number {
  const a2cMean = summary.a2c.meanDelta ?? summary.a2c.bestDelta
  const ppoMean = summary.ppo.meanDelta ?? summary.ppo.bestDelta
  return (
    1.5 * summary.inspect.meanFitCorrelation +
    0.75 * summary.inspect.finalTopRewardGate +
    summary.a2c.bestDelta +
    summary.ppo.bestDelta +
    a2cMean +
    ppoMean +
    0.25 * (summary.a2c.meanRawCorrelation + summary.ppo.meanRawCorrelation) +
    0.25 * (summary.a2c.topRewardGate + summary.ppo.topRewardGate)
  )
}

async function runScreenCandidateSummary({
  candidate,
  options,
}: {
  candidate: MaterializedRewardSearchCandidate
  options: RewardScreenOptions
}): Promise<ScreenCandidateSummary> {
  const inspectSummary = await runTrainingSummary({
    method: options.method,
    seed: `${options.seed}:${candidate.label}:inspect`,
    rewardConfig: candidate.rewardConfig,
    options: candidate.trainOptions,
    iterations: options.policy.inspectIterations,
    populationSize: options.policy.inspectPopulationSize,
    rlMode: 'none',
  })
  const inspect = summarizeStats(inspectSummary.generations)

  const vanillaSummary = await runTrainingSummary({
    method: options.method,
    seed: `${options.seed}:${candidate.label}:vanilla`,
    rewardConfig: candidate.rewardConfig,
    options: candidate.trainOptions,
    iterations: options.policy.rlIterations,
    populationSize: options.policy.rlPopulationSize,
    rlMode: 'none',
  })

  const a2cSummary = await runTrainingSummary({
    method: options.method,
    seed: `${options.seed}:${candidate.label}:a2c`,
    rewardConfig: candidate.rewardConfig,
    options: candidate.trainOptions,
    iterations: options.policy.rlIterations,
    populationSize: options.policy.rlPopulationSize,
    rlMode: 'a2c',
  })

  const ppoSummary = await runTrainingSummary({
    method: options.method,
    seed: `${options.seed}:${candidate.label}:ppo`,
    rewardConfig: candidate.rewardConfig,
    options: candidate.trainOptions,
    iterations: options.policy.rlIterations,
    populationSize: options.policy.rlPopulationSize,
    rlMode: 'ppo',
  })

  const summary: ScreenCandidateSummary = {
    candidate,
    inspect,
    a2c: summarizeRlScreen(a2cSummary, vanillaSummary),
    ppo: summarizeRlScreen(ppoSummary, vanillaSummary),
    score: 0,
  }
  summary.score = scoreScreenCandidate(summary)
  return summary
}

async function evaluateValidationShortlist(
  options: RewardValidationOptions,
  candidates: MaterializedRewardSearchCandidate[]
): Promise<{
  summaries: ScreenCandidateSummary[]
  shortlisted: MaterializedRewardSearchCandidate[]
}> {
  const prescreenPolicy = options.policy.prescreen
  const screenOptions: RewardScreenOptions = {
    seed: `${options.seed}:prescreen`,
    method: options.method,
    policy: prescreenPolicy,
    experiment: options.experiment,
    baseRewardConfig: options.baseRewardConfig,
  }

  const summaries: ScreenCandidateSummary[] = []
  for (const candidate of candidates) {
    summaries.push(
      await runScreenCandidateSummary({
        candidate,
        options: screenOptions,
      })
    )
  }

  summaries.sort((a, b) => b.score - a.score)
  return {
    summaries,
    shortlisted: summaries
      .slice(0, Math.min(prescreenPolicy.shortlistLimit, summaries.length))
      .map((summary) => summary.candidate),
  }
}

export async function evaluateRewardScreen(
  options: RewardScreenOptions,
  candidates = materializeRewardCandidates(
    options.experiment,
    buildRewardCandidateSpecs(options.baseRewardConfig)
  )
): Promise<RewardScreenEvaluationResult> {
  const summaries: ScreenCandidateSummary[] = []
  for (const candidate of candidates) {
    summaries.push(
      await runScreenCandidateSummary({
        candidate,
        options,
      })
    )
  }
  return { candidates: summaries }
}

export async function runRewardScreen(
  options: RewardScreenOptions
): Promise<void> {
  const candidates = materializeRewardCandidates(
    options.experiment,
    buildRewardCandidateSpecs(options.baseRewardConfig)
  )
  const result = await evaluateRewardScreen(options, candidates)

  console.log('\n=== Reward Screen ===')
  console.log(
    `Execution surface: ${formatSearchSurfaceLabel(options.experiment.surface)}`
  )
  console.log(
    `Inspect: iterations=${options.policy.inspectIterations} population=${options.policy.inspectPopulationSize}`
  )
  console.log(
    `RL diagnostic: iterations=${options.policy.rlIterations} population=${options.policy.rlPopulationSize}`
  )
  console.log(`Candidates: ${candidates.map((c) => c.label).join(', ')}`)
  console.log()

  for (const summary of result.candidates) {
    console.log(`=== Candidate: ${summary.candidate.label} ===`)
    console.log(
      `Config: ${rewardConfigSummary(summary.candidate.rewardConfig)}`
    )
    printInspectSummary(summary.candidate.label, summary.inspect)
    console.log(
      `  a2c: bestDelta=${fmtNum(summary.a2c.bestDelta)} meanDelta=${summary.a2c.meanDelta == null ? 'n/a' : fmtNum(summary.a2c.meanDelta)} meanRawCorr=${fmtNum(summary.a2c.meanRawCorrelation)} topRewardGate=${fmtNum(summary.a2c.topRewardGate)}`
    )
    console.log(
      `  ppo: bestDelta=${fmtNum(summary.ppo.bestDelta)} meanDelta=${summary.ppo.meanDelta == null ? 'n/a' : fmtNum(summary.ppo.meanDelta)} meanRawCorr=${fmtNum(summary.ppo.meanRawCorrelation)} topRewardGate=${fmtNum(summary.ppo.topRewardGate)}`
    )
    console.log()
  }
}

function aggregateValidation(
  rows: Array<{
    vanilla: TrainingSummary
    rl: TrainingSummary
  }>
): AggregateValidation {
  if (rows.length === 0) {
    return {
      bestDeltaMean: 0,
      meanDeltaMean: null,
      rawCorrelationMean: 0,
      fitCorrelationMean: 0,
      topRewardGateMean: 0,
    }
  }
  const bestDeltaMean =
    rows.reduce(
      (sum, row) => sum + (row.rl.bestFitness - row.vanilla.bestFitness),
      0
    ) / rows.length
  const meanRows = rows.filter(
    (row) => row.rl.populationMean != null && row.vanilla.populationMean != null
  )
  const meanDeltaMean =
    meanRows.length > 0
      ? meanRows.reduce(
          (sum, row) =>
            sum +
            ((row.rl.populationMean as number) -
              (row.vanilla.populationMean as number)),
          0
        ) / meanRows.length
      : null
  const rlStats = rows.map((row) => summarizeStats(row.rl.generations))
  return {
    bestDeltaMean,
    meanDeltaMean,
    rawCorrelationMean:
      rlStats.reduce((sum, stat) => sum + stat.meanRawCorrelation, 0) /
      rlStats.length,
    fitCorrelationMean:
      rlStats.reduce((sum, stat) => sum + stat.meanFitCorrelation, 0) /
      rlStats.length,
    topRewardGateMean:
      rlStats.reduce((sum, stat) => sum + stat.finalTopRewardGate, 0) /
      rlStats.length,
  }
}

function validationScore(
  a2c: AggregateValidation,
  ppo: AggregateValidation
): number {
  const meanPart =
    (a2c.meanDeltaMean ?? a2c.bestDeltaMean) +
    (ppo.meanDeltaMean ?? ppo.bestDeltaMean)
  return (
    a2c.bestDeltaMean +
    ppo.bestDeltaMean +
    meanPart +
    0.5 * (a2c.topRewardGateMean + ppo.topRewardGateMean) +
    0.25 * (a2c.rawCorrelationMean + ppo.rawCorrelationMean)
  )
}

function printValidationSummary(
  label: string,
  mode: ScreenRlMode,
  aggregate: AggregateValidation
): void {
  console.log(
    `  ${label} ${mode}: bestDeltaMean=${fmtNum(aggregate.bestDeltaMean)} meanDeltaMean=${aggregate.meanDeltaMean == null ? 'n/a' : fmtNum(aggregate.meanDeltaMean)} rawCorrMean=${fmtNum(aggregate.rawCorrelationMean)} fitCorrMean=${fmtNum(aggregate.fitCorrelationMean)} topRewardGateMean=${fmtNum(aggregate.topRewardGateMean)}`
  )
}

export function createRewardScreenArtifactBundle(
  options: RewardScreenOptions,
  result: RewardScreenEvaluationResult
): SearchArtifactBundle<
  RewardScreenArtifactConfig,
  RewardScreenEvaluationResult
> {
  return {
    config: {
      kind: 'reward-screen',
      surface: options.experiment.surface,
      profile: {
        name: options.experiment.profile.name,
        label: options.experiment.profile.label,
      },
      method: options.method,
      seed: options.seed,
      policy: options.policy,
    },
    results: result,
    summary: formatRewardScreenArtifactSummary(options, result),
  }
}

export function formatRewardScreenArtifactSummary(
  options: RewardScreenOptions,
  result: RewardScreenEvaluationResult
): string {
  const lines: string[] = []
  lines.push('Reward Screen Summary')
  lines.push('====================')
  lines.push('')
  lines.push(`Surface: ${formatSearchSurfaceLabel(options.experiment.surface)}`)
  lines.push(
    `Profile: ${options.experiment.profile.label} (${options.experiment.profile.name})`
  )
  lines.push(`Method: ${options.method}`)
  lines.push(`Seed: ${options.seed}`)
  lines.push(
    `Inspect: iterations=${options.policy.inspectIterations} population=${options.policy.inspectPopulationSize}`
  )
  lines.push(
    `RL diagnostic: iterations=${options.policy.rlIterations} population=${options.policy.rlPopulationSize}`
  )
  lines.push('')

  for (const summary of result.candidates) {
    lines.push(`Candidate: ${summary.candidate.label}`)
    lines.push(
      `  Config: ${rewardConfigSummary(summary.candidate.rewardConfig)}`
    )
    lines.push(`  ${formatScreenCandidateSummaryLine(summary)}`)
    lines.push('')
  }

  return `${lines.join('\n')}\n`
}

export function createRewardValidationArtifactBundle(
  options: RewardValidationOptions,
  result: RewardValidationEvaluationResult
): SearchArtifactBundle<
  RewardValidationArtifactConfig,
  RewardValidationEvaluationResult
> {
  return {
    config: {
      kind: 'reward-validation',
      surface: options.experiment.surface,
      profile: {
        name: options.experiment.profile.name,
        label: options.experiment.profile.label,
      },
      method: options.method,
      seed: options.seed,
      policy: options.policy,
      candidateLabels: options.candidateLabels,
    },
    results: result,
    summary: formatRewardValidationArtifactSummary(options, result),
  }
}

export function formatRewardValidationArtifactSummary(
  options: RewardValidationOptions,
  result: RewardValidationEvaluationResult
): string {
  const lines: string[] = []
  lines.push('Reward Validation Summary')
  lines.push('=========================')
  lines.push('')
  lines.push(`Surface: ${formatSearchSurfaceLabel(options.experiment.surface)}`)
  lines.push(
    `Profile: ${options.experiment.profile.label} (${options.experiment.profile.name})`
  )
  lines.push(`Method: ${options.method}`)
  lines.push(`Seed prefix: ${options.seed}`)
  lines.push(
    `Validation: iterations=${options.policy.iterations} population=${options.policy.populationSize} seeds=${options.policy.seeds.join(', ')}`
  )
  lines.push('')

  if (
    result.shortlistedCandidates != null &&
    result.shortlistSummaries != null &&
    options.candidateLabels == null
  ) {
    lines.push('Shortlist Screen')
    lines.push('--------------')
    lines.push(
      `Inspect: iterations=${options.policy.prescreen.inspectIterations} population=${options.policy.prescreen.inspectPopulationSize}`
    )
    lines.push(
      `RL diagnostic: iterations=${options.policy.prescreen.rlIterations} population=${options.policy.prescreen.rlPopulationSize}`
    )
    for (const summary of result.shortlistSummaries) {
      lines.push(
        `  ${summary.candidate.label}: ${formatScreenCandidateSummaryLine(summary)}`
      )
    }
    lines.push(
      `Shortlisted: ${result.shortlistedCandidates.map((candidate) => candidate.label).join(', ')}`
    )
    lines.push('')
  }

  for (const entry of result.candidates) {
    lines.push(`Candidate: ${entry.candidate.label}`)
    lines.push(`  Config: ${rewardConfigSummary(entry.candidate.rewardConfig)}`)
    lines.push(
      `  a2c: bestDeltaMean=${fmtNum(entry.a2c.bestDeltaMean)} meanDeltaMean=${entry.a2c.meanDeltaMean == null ? 'n/a' : fmtNum(entry.a2c.meanDeltaMean)} rawCorrMean=${fmtNum(entry.a2c.rawCorrelationMean)} fitCorrMean=${fmtNum(entry.a2c.fitCorrelationMean)} topRewardGateMean=${fmtNum(entry.a2c.topRewardGateMean)}`
    )
    lines.push(
      `  ppo: bestDeltaMean=${fmtNum(entry.ppo.bestDeltaMean)} meanDeltaMean=${entry.ppo.meanDeltaMean == null ? 'n/a' : fmtNum(entry.ppo.meanDeltaMean)} rawCorrMean=${fmtNum(entry.ppo.rawCorrelationMean)} fitCorrMean=${fmtNum(entry.ppo.fitCorrelationMean)} topRewardGateMean=${fmtNum(entry.ppo.topRewardGateMean)}`
    )
    lines.push('')
  }

  if (result.bestCandidate != null) {
    lines.push(`Recommendation: ${result.bestCandidate.candidate.label}`)
  }

  return `${lines.join('\n')}\n`
}

export async function evaluateRewardValidation(
  options: RewardValidationOptions
): Promise<RewardValidationEvaluationResult> {
  const allCandidates = materializeRewardCandidates(
    options.experiment,
    buildRewardCandidateSpecs(options.baseRewardConfig)
  )
  let candidates = selectRewardCandidates(
    allCandidates,
    options.candidateLabels
  )
  if (candidates.length === 0) {
    throw new Error('No reward candidates selected for validation.')
  }

  let shortlistSummaries: ScreenCandidateSummary[] | undefined
  let shortlistedCandidates: MaterializedRewardSearchCandidate[] | undefined
  if (options.candidateLabels == null || options.candidateLabels.length === 0) {
    const shortlist = await evaluateValidationShortlist(options, candidates)
    shortlistSummaries = shortlist.summaries
    shortlistedCandidates = shortlist.shortlisted
    candidates = shortlist.shortlisted
  }

  const results: RewardValidationCandidateResult[] = []
  let bestCandidate: RewardValidationCandidateResult | undefined

  for (const candidate of candidates) {
    const a2cRows: Array<{ vanilla: TrainingSummary; rl: TrainingSummary }> = []
    const ppoRows: Array<{ vanilla: TrainingSummary; rl: TrainingSummary }> = []
    const validationPolicy = options.policy

    for (const seed of validationPolicy.seeds) {
      const vanilla = await runTrainingSummary({
        method: options.method,
        seed: `${options.seed}:${candidate.label}:${seed}:vanilla`,
        rewardConfig: candidate.rewardConfig,
        options: candidate.trainOptions,
        iterations: validationPolicy.iterations,
        populationSize: validationPolicy.populationSize,
        rlMode: 'none',
      })
      for (const rlMode of ['a2c', 'ppo'] as const) {
        const rl = await runTrainingSummary({
          method: options.method,
          seed: `${options.seed}:${candidate.label}:${seed}:${rlMode}`,
          rewardConfig: candidate.rewardConfig,
          options: candidate.trainOptions,
          iterations: validationPolicy.iterations,
          populationSize: validationPolicy.populationSize,
          rlMode,
        })
        if (rlMode === 'a2c') {
          a2cRows.push({ vanilla, rl })
        } else {
          ppoRows.push({ vanilla, rl })
        }
      }
    }

    const result: RewardValidationCandidateResult = {
      candidate,
      a2c: aggregateValidation(a2cRows),
      ppo: aggregateValidation(ppoRows),
      score: validationScore(
        aggregateValidation(a2cRows),
        aggregateValidation(ppoRows)
      ),
    }
    results.push(result)

    const bestScore =
      bestCandidate == null ? Number.NEGATIVE_INFINITY : bestCandidate.score
    if (result.score > bestScore) {
      bestCandidate = result
    }
  }

  return {
    candidates: results,
    shortlistedCandidates,
    shortlistSummaries,
    bestCandidate,
  }
}

export async function runRewardValidation(
  options: RewardValidationOptions
): Promise<void> {
  const result = await evaluateRewardValidation(options)

  console.log('\n=== Reward Validation ===')
  console.log(
    `Execution surface: ${formatSearchSurfaceLabel(options.experiment.surface)}`
  )
  console.log(
    `Iterations=${options.policy.iterations} population=${options.policy.populationSize} seeds=${options.policy.seeds.join(', ')}`
  )
  console.log(
    `Candidates: ${result.candidates.map((entry) => entry.candidate.label).join(', ')}`
  )
  console.log()

  if (
    result.shortlistedCandidates != null &&
    result.shortlistSummaries != null &&
    options.candidateLabels == null
  ) {
    const prescreenPolicy = options.policy.prescreen
    console.log('=== Validation Shortlist Screen ===')
    console.log(
      `Inspect: iterations=${prescreenPolicy.inspectIterations} population=${prescreenPolicy.inspectPopulationSize}`
    )
    console.log(
      `RL diagnostic: iterations=${prescreenPolicy.rlIterations} population=${prescreenPolicy.rlPopulationSize}`
    )
    for (const summary of result.shortlistSummaries) {
      console.log(`  screening ${summary.candidate.label}...`)
      console.log(
        `    inspectFitCorr=${fmtNum(summary.inspect.meanFitCorrelation)} topRewardGate=${fmtNum(summary.inspect.finalTopRewardGate)} a2cBestDelta=${fmtNum(summary.a2c.bestDelta)} ppoBestDelta=${fmtNum(summary.ppo.bestDelta)} score=${fmtNum(summary.score)}`
      )
    }
    console.log(
      `Shortlisted: ${result.shortlistedCandidates.map((candidate) => candidate.label).join(', ')}`
    )
    console.log()
  }

  for (const entry of result.candidates) {
    console.log(`=== Candidate: ${entry.candidate.label} ===`)
    console.log(`Config: ${rewardConfigSummary(entry.candidate.rewardConfig)}`)
    printValidationSummary(entry.candidate.label, 'a2c', entry.a2c)
    printValidationSummary(entry.candidate.label, 'ppo', entry.ppo)
    console.log()
  }

  if (result.bestCandidate == null) return

  const actionBand = result.bestCandidate.candidate.rewardConfig.actionBandCost
  const turnConflict =
    result.bestCandidate.candidate.rewardConfig.turnConflictPenalty
  console.log('=== Recommendation ===')
  console.log(
    `Reward design: ${result.bestCandidate.candidate.label} (${rewardConfigSummary(result.bestCandidate.candidate.rewardConfig)})`
  )
  console.log(
    `Behavior cost: ${actionBand > 0 || turnConflict > 0 ? `actionBand=${actionBand} turnConflict=${turnConflict}` : 'disabled'}`
  )
  console.log(
    `Short-run screen: demo inspect screen --profile default --inspectIterations 3 --inspectPopulationSize 100 --rlIterations 3 --rlPopulationSize 100`
  )
  console.log(
    `15-gen validation: demo inspect validate --profile default --iterations 15 --populationSize ${options.policy.populationSize} --seeds ${options.policy.seeds.join(',')} --candidates ${result.bestCandidate.candidate.label}`
  )
}
