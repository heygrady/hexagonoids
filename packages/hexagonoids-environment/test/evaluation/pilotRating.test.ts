import { createRulePilot } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { doNothingAgent } from '../../src/agents/doNothingAgent.js'
import { randomAgent } from '../../src/agents/randomAgent.js'
import type { CreatePilot } from '../../src/evaluation/flyTogether.js'
import { ratePilot } from '../../src/evaluation/pilotRating.js'

const ruleBased: CreatePilot = ({ rng }) => createRulePilot(rng)
const dummy: CreatePilot = (game) => ({
  fly: (state, playerId) =>
    doNothingAgent(state, playerId, { rng: game.rng, memory: {} }),
})
const random: CreatePilot = (game) => ({
  fly: (state, playerId) =>
    randomAgent(state, playerId, { rng: game.rng, memory: {} }),
})

describe('ratePilot', () => {
  it('separates rule-based, random, and dummy pilots monotonically across the 4 axes', () => {
    const rule = ratePilot(ruleBased)
    const rand = ratePilot(random)
    const idle = ratePilot(dummy)

    for (const r of [rule, rand, idle]) {
      expect(r.overall).toBeGreaterThanOrEqual(0)
      expect(r.overall).toBeLessThanOrEqual(100)
      expect(r.marksmanship).toBeGreaterThanOrEqual(0)
      expect(r.marksmanship).toBeLessThanOrEqual(100)
      expect(r.evasion).toBeGreaterThanOrEqual(0)
      expect(r.evasion).toBeLessThanOrEqual(100)
      expect(r.accuracy).toBeGreaterThanOrEqual(0)
      expect(r.accuracy).toBeLessThanOrEqual(100)
      expect(r.combat).toBeGreaterThanOrEqual(0)
      expect(r.combat).toBeLessThanOrEqual(100)
      expect(r.details.evasionTotal).toBe(12)
      expect(r.details.timeTrial.trials).toHaveLength(8)
    }

    // Rule-based clearly leads random and dummy.
    expect(rule.combat).toBeCloseTo(75, 4)
    expect(rule.marksmanship).toBeGreaterThan(rand.marksmanship)
    expect(rule.accuracy).toBeGreaterThan(rand.accuracy)
    expect(rule.combat).toBeGreaterThan(rand.combat)
    expect(rule.overall).toBeGreaterThan(rand.overall)
    expect(rand.overall).toBeGreaterThanOrEqual(idle.overall)
  })
})
