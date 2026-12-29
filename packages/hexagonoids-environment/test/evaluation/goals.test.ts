import { describe, expect, it } from 'vite-plus/test'

import { doNothingAgent } from '../../src/agents/doNothingAgent.js'
import type { GameMetrics, Hit } from '../../src/evaluation/flightRecorder.js'
import { type Goal, scoreFlight } from '../../src/evaluation/goals.js'
import { simulateGame } from '../../src/evaluation/simulateGame.js'

const nothing = simulateGame(doNothingAgent, { maxTicks: 1 }, 'nothing')
/** A flight of 90 seconds, in motion all the time. */
const flight = (what: Partial<GameMetrics>): GameMetrics => ({
  ...nothing,
  timeAlive: 90_000,
  timeMoving: 90_000,
  ...what,
})
const goal: Goal = { rock: 1, ship: 2, closeCalls: false }
const rock: Hit = { what: 'rock', points: 50, speed: 1 }

describe('scoreFlight', () => {
  it('counts rocks and ships as the goal says', () => {
    const hits: Hit[] = [rock, { what: 'ship', points: 1000, speed: 1 }]
    expect(scoreFlight(goal, flight({ hits, shotsFired: 2 }))).toBe(2050)
  })

  it('counts a hit from a ship that stands still for nothing', () => {
    const score = (speed: number) =>
      scoreFlight(goal, flight({ hits: [{ ...rock, speed }], shotsFired: 1 }))
    expect(score(0)).toBe(0)
    expect(score(0.05)).toBe(25)
    expect(score(0.1)).toBe(50)
    expect(score(1)).toBe(50)
  })

  it('does not penalize missed shots (Burst Reserve enforces firing discipline)', () => {
    const score = (shotsFired: number) =>
      scoreFlight(goal, flight({ hits: [rock, rock, rock], shotsFired }))
    expect(score(3)).toBe(150)
    expect(score(10)).toBe(150)
    expect(score(20)).toBe(150)
  })

  it('counts hits for less when the ship stands still most of the time', () => {
    const score = (timeMoving: number) =>
      scoreFlight(goal, flight({ hits: [rock], shotsFired: 1, timeMoving }))
    expect(score(0)).toBe(0)
    expect(score(18_000)).toBeCloseTo(25)
    expect(score(36_000)).toBeCloseTo(50)
    expect(score(90_000)).toBe(50)
  })

  it('counts hits for less when the ship crashes early', () => {
    const score = (seconds: number) =>
      scoreFlight(
        goal,
        flight({
          hits: [rock],
          shotsFired: 1,
          timeAlive: seconds * 1000,
          timeMoving: seconds * 1000,
        })
      )
    expect(score(45)).toBe(25)
    expect(score(90)).toBe(50)
    expect(score(300)).toBe(50)
  })

  it('gives nothing for a long flight without a hit', () => {
    const long = { timeAlive: 600_000, timeMoving: 600_000 }
    expect(scoreFlight(goal, flight(long))).toBe(0)
  })
})
