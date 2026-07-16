import type { ResolvedTrainingProfile } from '../profiles/types.js'
import type { TrainOptions } from '../training/train.js'

export type SearchOwnedConcern =
  | 'candidate-generation-policy'
  | 'shortlist-policy'
  | 'validation-policy'
  | 'ranking-policy'
  | 'artifact-writing'

export type SearchReusedConcern =
  | 'profile-definition'
  | 'profile-resolution'
  | 'train-evaluation-rig'
  | 'inspect-evaluation-rig'

export type SearchExcludedConcern =
  | 'profile-semantics'
  | 'environment-semantics'
  | 'reward-semantics'
  | 'fitness-semantics'
  | 'browser-observe-execution'

export interface SearchOwnershipModel {
  owns: readonly SearchOwnedConcern[]
  reuses: readonly SearchReusedConcern[]
  doesNotOwn: readonly SearchExcludedConcern[]
}

export const SEARCH_OWNERSHIP_MODEL = {
  owns: [
    'candidate-generation-policy',
    'shortlist-policy',
    'validation-policy',
    'ranking-policy',
    'artifact-writing',
  ],
  reuses: [
    'profile-definition',
    'profile-resolution',
    'train-evaluation-rig',
    'inspect-evaluation-rig',
  ],
  doesNotOwn: [
    'profile-semantics',
    'environment-semantics',
    'reward-semantics',
    'fitness-semantics',
    'browser-observe-execution',
  ],
} as const satisfies SearchOwnershipModel

export type SearchSurface =
  | 'inspect-screen'
  | 'inspect-validate'
  | 'search-runner'

export interface SearchExperimentContext {
  surface: SearchSurface
  profile: ResolvedTrainingProfile
  trainOptions: Partial<TrainOptions>
}

export function createSearchExperimentContext(options: {
  surface: SearchSurface
  profile: ResolvedTrainingProfile
  trainOptions: Partial<TrainOptions>
}): SearchExperimentContext {
  return {
    surface: options.surface,
    profile: options.profile,
    trainOptions: options.trainOptions,
  }
}

export function formatSearchSurfaceLabel(surface: SearchSurface): string {
  switch (surface) {
    case 'inspect-screen':
      return 'inspect screen (human-facing)'
    case 'inspect-validate':
      return 'inspect validate (human-facing)'
    case 'search-runner':
      return 'search runner'
  }
}
