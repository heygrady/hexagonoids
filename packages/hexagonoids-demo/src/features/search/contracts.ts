import type { TrainingProfileHooks } from '../profiles/types.js'
import type { TrainOptions } from '../training/train.js'

export interface SearchDimensionSpec {
  key: string
  values: ReadonlyArray<string | number | boolean>
  label?: string | undefined
  description?: string | undefined
}

export interface SearchCandidateProvenance {
  family: string
  strategy: string
}

export interface SearchCandidateSpecBase {
  label: string
  configOverrides?: Partial<TrainOptions> | undefined
  hookOverrides?: Partial<TrainingProfileHooks> | undefined
  provenance: SearchCandidateProvenance
}

export interface MaterializedSearchCandidateBase {
  label: string
  baseProfileName: string
  baseProfileLabel: string
  resolvedConfigOverrides: Partial<TrainOptions>
  hooks: TrainingProfileHooks
  trainOptions: Partial<TrainOptions>
  provenance: SearchCandidateProvenance
}

export interface SearchScreenPolicy {
  inspectIterations: number
  inspectPopulationSize: number
  rlIterations: number
  rlPopulationSize: number
  shortlistLimit: number
}

export interface SearchValidationPolicy {
  iterations: number
  populationSize: number
  seeds: string[]
  prescreen: SearchScreenPolicy
}

export interface SearchRankingPolicy {
  id: string
  label?: string | undefined
  description?: string | undefined
}

export interface SearchArtifactFiles {
  config: string
  results: string
  summary: string
}

export interface SearchArtifactPlan {
  rootDir: string
  files: SearchArtifactFiles
}

export interface SearchSpec {
  id: string
  baseProfile: string
  dimensions: SearchDimensionSpec[]
  candidateStrategy: string
  screenPolicy: SearchScreenPolicy
  validationPolicy: SearchValidationPolicy
  rankingPolicy: SearchRankingPolicy
  artifactPlan: SearchArtifactPlan
}

export interface SearchArtifactPayload<TResult = unknown> {
  experimentId: string
  baseProfile: string
  rankingPolicy: SearchRankingPolicy
  results: TResult
}

export interface SearchArtifactBundle<TConfig = unknown, TResult = unknown> {
  config: TConfig
  results: TResult
  summary: string
}

export function createSearchScreenPolicy(
  policy: SearchScreenPolicy
): SearchScreenPolicy {
  return policy
}

export function createValidationPrescreenPolicy(options: {
  iterations: number
  populationSize: number
  shortlistLimit?: number | undefined
}): SearchScreenPolicy {
  return {
    inspectIterations: Math.min(3, Math.max(1, options.iterations)),
    inspectPopulationSize: Math.min(100, Math.max(5, options.populationSize)),
    rlIterations: Math.min(3, Math.max(1, options.iterations)),
    rlPopulationSize: Math.min(100, Math.max(5, options.populationSize)),
    shortlistLimit: options.shortlistLimit ?? 2,
  }
}

export function createSearchValidationPolicy(
  policy: SearchValidationPolicy
): SearchValidationPolicy {
  return policy
}
