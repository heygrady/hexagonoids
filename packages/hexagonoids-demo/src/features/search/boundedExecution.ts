import type { SearchArtifactPlan, SearchSpec } from './contracts.js'

export type BoundedSearchDomain =
  | 'reward-coefficients'
  | 'behavioral-gates'
  | 'fitness-weights'
  | 'profile-variants'

export type DeferredSearchCapability =
  | 'arbitrary-code-mutation'
  | 'browser-execution'
  | 'llm-guided-proposals'
  | 'whole-train-option-search'

export interface BoundedSearchExecutionSpec extends SearchSpec {
  kind: 'bounded-search'
  domains: BoundedSearchDomain[]
}

export interface BoundedSearchExecutionReadiness {
  profileFirst: true
  typedCandidateMaterialization: true
  typedEvaluation: true
  artifactWriting: true
  deferred: DeferredSearchCapability[]
}

export const BOUNDED_SEARCH_EXECUTION_READINESS: BoundedSearchExecutionReadiness =
  {
    profileFirst: true,
    typedCandidateMaterialization: true,
    typedEvaluation: true,
    artifactWriting: true,
    deferred: [
      'arbitrary-code-mutation',
      'browser-execution',
      'llm-guided-proposals',
      'whole-train-option-search',
    ],
  }

export const DEFAULT_BOUNDED_SEARCH_DOMAINS: BoundedSearchDomain[] = [
  'reward-coefficients',
  'behavioral-gates',
  'fitness-weights',
  'profile-variants',
]

export function createBoundedSearchExecutionSpec(
  spec: Omit<BoundedSearchExecutionSpec, 'kind'>
): BoundedSearchExecutionSpec {
  return {
    kind: 'bounded-search',
    ...spec,
  }
}

export function formatBoundedSearchDomains(
  domains: readonly BoundedSearchDomain[]
): string {
  return domains.join(', ')
}

export function formatDeferredSearchCapabilities(
  deferred: readonly DeferredSearchCapability[]
): string {
  return deferred.join(', ')
}

export function createDefaultSearchArtifactPlan(
  experimentId: string
): SearchArtifactPlan {
  return {
    rootDir: `.artifacts/search/${experimentId}`,
    files: {
      config: 'config.json',
      results: 'results.json',
      summary: 'summary.txt',
    },
  }
}
