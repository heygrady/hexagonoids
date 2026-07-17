import { describe, expect, it } from 'vitest'

import { resolveTrainingConfig } from '../src/features/training/train.js'

describe('resolveTrainingConfig', () => {
  it('uses explicit full-game defaults for direct training calls', () => {
    expect(resolveTrainingConfig({})).toMatchObject({
      scenarioWeight: 0,
      fullGameWeight: 1,
      curriculumWeight: 0,
    })
  })

  it('does not add full-game evaluation to an explicit scenario-only mix', () => {
    expect(resolveTrainingConfig({ scenarioWeight: 1 })).toMatchObject({
      scenarioWeight: 1,
      fullGameWeight: 0,
      curriculumWeight: 0,
    })
  })

  it('makes the legacy evaluation seed count control both evaluation modes', () => {
    expect(
      resolveTrainingConfig({ evaluationSeedsPerOrganism: 3 })
    ).toMatchObject({
      scenarioSeedsPerOrganism: 3,
      fullGameSeedsPerOrganism: 3,
    })
  })

  it('preserves mode-specific seed overrides', () => {
    expect(
      resolveTrainingConfig({
        evaluationSeedsPerOrganism: 3,
        scenarioSeedsPerOrganism: 2,
        fullGameSeedsPerOrganism: 4,
      })
    ).toMatchObject({
      scenarioSeedsPerOrganism: 2,
      fullGameSeedsPerOrganism: 4,
    })
  })

  it('rejects warmup that leaves no main training generations', () => {
    expect(() =>
      resolveTrainingConfig({
        iterations: 3,
        rlMode: 'ppo',
        rlWarmupGenerations: 3,
      })
    ).toThrow(/warmup/i)
  })

  it('rejects an empty evaluation mix', () => {
    expect(() =>
      resolveTrainingConfig({
        scenarioWeight: 0,
        fullGameWeight: 0,
        curriculumWeight: 0,
      })
    ).toThrow(/weight/i)
  })
})
