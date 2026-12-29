import {
  BULLET_SPEED,
  createRulePilot,
  HOME,
  ROCK_MEDIUM_SPEED,
  TURN_RATE,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { doNothingAgent } from '../../src/agents/doNothingAgent.js'
import { randomAgent } from '../../src/agents/randomAgent.js'
import type { CreatePilot } from '../../src/evaluation/flyTogether.js'
import {
  runTimeTrialExam,
  solveIntercept,
  TIME_TRIAL_SPECS,
} from '../../src/evaluation/timeTrialExam.js'

const ruleBased: CreatePilot = ({ rng }) => createRulePilot(rng)
const dummy: CreatePilot = (game) => ({
  fly: (state, playerId) =>
    doNothingAgent(state, playerId, { rng: game.rng, memory: {} }),
})
const random: CreatePilot = (game) => ({
  fly: (state, playerId) =>
    randomAgent(state, playerId, { rng: game.rng, memory: {} }),
})

describe('solveIntercept', () => {
  it('computes zero turn time and exact flight time for a stationary target straight ahead', () => {
    const angle = 0.1 // radians ahead on Home
    const sol = solveIntercept(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: Math.cos(angle), z: Math.sin(angle) },
      { x: 0, y: 0, z: 0 },
      HOME.radius
    )
    expect(sol.possible).toBe(true)
    expect(sol.leadAngle).toBeCloseTo(0, 6)
    expect(sol.turnTime).toBeCloseTo(0, 6)
    expect(sol.flightTime).toBeCloseTo(angle / BULLET_SPEED, 5)
    expect(sol.minTime).toBeCloseTo(sol.flightTime, 6)
  })

  it('adds turn time proportional to |leadAngle| / TURN_RATE for off-axis targets', () => {
    const dist = 0.12
    const bearing = Math.PI / 2 // directly to the right (+x since right = up × fwd = (1,0,0))
    const sol = solveIntercept(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: Math.sin(dist), y: Math.cos(dist), z: 0 },
      { x: 0, y: 0, z: 0 },
      HOME.radius
    )
    expect(sol.possible).toBe(true)
    expect(sol.leadAngle).toBeCloseTo(bearing, 4)
    expect(sol.turnTime).toBeCloseTo(bearing / TURN_RATE, 4)
    expect(sol.minTime).toBeCloseTo(sol.turnTime + sol.flightTime, 6)
  })

  it('leads a crossing target in the direction of relative velocity', () => {
    const dist = 0.1
    const sol = solveIntercept(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: Math.cos(dist), z: Math.sin(dist) },
      { x: ROCK_MEDIUM_SPEED, y: 0, z: 0 },
      HOME.radius
    )
    expect(sol.possible).toBe(true)
    expect(sol.leadAngle).toBeGreaterThan(0)
    expect(sol.minTime).toBeGreaterThan(dist / BULLET_SPEED)
  })

  it('marks targets beyond BULLET_LIFETIME range as impossible', () => {
    const farAngle = 0.8 // >> BULLET_TRAVEL_DISTANCE (~0.283 rad)
    const sol = solveIntercept(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: Math.cos(farAngle), z: Math.sin(farAngle) },
      { x: 0, y: 0, z: 0 },
      HOME.radius
    )
    expect(sol.possible).toBe(false)
    expect(sol.minTime).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('runTimeTrialExam', () => {
  it('runs all 8 deterministic trials and marks them solvable', () => {
    expect(TIME_TRIAL_SPECS).toHaveLength(8)
    const result = runTimeTrialExam(ruleBased)
    expect(result.trials).toHaveLength(8)
    for (const t of result.trials) {
      expect(t.possible).toBe(true)
      expect(Number.isFinite(t.tPerfect)).toBe(true)
      expect(t.efficiency).toBeGreaterThanOrEqual(0)
      expect(t.efficiency).toBeLessThanOrEqual(1)
    }
  })

  it('scores ruleBased significantly above dummy and random pilots', () => {
    const rule = runTimeTrialExam(ruleBased)
    const rand = runTimeTrialExam(random)
    const idle = runTimeTrialExam(dummy)

    expect(idle.hitRate).toBe(0)
    expect(idle.marksmanship).toBe(0)
    expect(rule.hitRate).toBeGreaterThanOrEqual(rand.hitRate)
    expect(rule.avgShotEfficiency).toBeGreaterThan(rand.avgShotEfficiency)
    expect(rule.marksmanship).toBeGreaterThan(rand.marksmanship)
    expect(rule.marksmanship).toBeGreaterThan(20)
  })
})
