import type { RewardConfig } from '@heygrady/hexagonoids-environment'
import {
  mergeTrainingProfileConfig,
  mergeTrainingProfileHooks,
} from '../profiles/index.js'
import type { TrainingProfileHooks } from '../profiles/types.js'
import type { TrainOptions } from '../training/train.js'
import type {
  MaterializedSearchCandidateBase,
  SearchCandidateSpecBase,
} from './contracts.js'
import type { SearchExperimentContext } from './types.js'

export interface RewardSearchCandidateSpec extends SearchCandidateSpecBase {
  rewardConfig: RewardConfig
}

export interface MaterializedRewardSearchCandidate
  extends MaterializedSearchCandidateBase {
  rewardConfig: RewardConfig
}

function clampRewardCoefficient(value: number): number {
  return Math.max(-1, Math.min(1, value))
}

export function buildRewardCandidateSpecs(
  baseRewardConfig: RewardConfig
): RewardSearchCandidateSpec[] {
  const carryForwardActionBand =
    baseRewardConfig.actionBandCost > 0
      ? baseRewardConfig.actionBandCost
      : 0.006
  const engagementBase =
    baseRewardConfig.engagementReward !== 0
      ? baseRewardConfig.engagementReward
      : 0.01
  const progressBase =
    baseRewardConfig.progressReward !== 0
      ? baseRewardConfig.progressReward
      : 0.05

  const current: RewardSearchCandidateSpec = {
    label: 'carry-forward-baseline',
    rewardConfig: {
      ...baseRewardConfig,
      actionBandCost: carryForwardActionBand,
    },
    provenance: {
      family: 'reward-screen',
      strategy: 'carry-forward-baseline',
    },
  }

  const accessFirst: RewardSearchCandidateSpec = {
    label: 'access-first',
    rewardConfig: {
      ...current.rewardConfig,
      engagementReward: clampRewardCoefficient(engagementBase * 2),
      progressReward: clampRewardCoefficient(progressBase * 0.7),
    },
    provenance: {
      family: 'reward-screen',
      strategy: 'access-first',
    },
  }

  const controlFirst: RewardSearchCandidateSpec = {
    label: 'control-first',
    rewardConfig: {
      ...current.rewardConfig,
      engagementReward: clampRewardCoefficient(engagementBase * 0.8),
      progressReward: clampRewardCoefficient(progressBase * 1.5),
    },
    provenance: {
      family: 'reward-screen',
      strategy: 'control-first',
    },
  }

  return [current, accessFirst, controlFirst]
}

export function materializeRewardCandidate(
  experiment: SearchExperimentContext,
  candidate: RewardSearchCandidateSpec
): MaterializedRewardSearchCandidate {
  const hooks = mergeTrainingProfileHooks(
    experiment.profile.hooks,
    experiment.trainOptions.runtimeHooks as
      | Partial<TrainingProfileHooks>
      | undefined,
    candidate.hookOverrides
  )
  const resolvedConfigOverrides = mergeTrainingProfileConfig(
    candidate.configOverrides,
    {
      runtimeHooks: hooks,
    }
  ) as Partial<TrainOptions>
  const trainOptions = mergeTrainingProfileConfig(
    experiment.trainOptions,
    resolvedConfigOverrides
  ) as Partial<TrainOptions>

  return {
    label: candidate.label,
    baseProfileName: experiment.profile.name,
    baseProfileLabel: experiment.profile.label,
    resolvedConfigOverrides,
    rewardConfig: candidate.rewardConfig,
    trainOptions,
    hooks,
    provenance: candidate.provenance,
  }
}

export function materializeRewardCandidates(
  experiment: SearchExperimentContext,
  candidates: RewardSearchCandidateSpec[]
): MaterializedRewardSearchCandidate[] {
  return candidates.map((candidate) =>
    materializeRewardCandidate(experiment, candidate)
  )
}

export function selectRewardCandidates(
  candidates: MaterializedRewardSearchCandidate[],
  labels: string[] | undefined
): MaterializedRewardSearchCandidate[] {
  if (labels == null || labels.length === 0) {
    return candidates
  }
  return candidates.filter((candidate) => labels.includes(candidate.label))
}
