import { describe, expect, it } from 'vite-plus/test'

import { doNothingAgent } from '../../src/agents/doNothingAgent.js'
import { type Goal, scoreFlight } from '../../src/evaluation/goals.js'
import {
  type GameMetrics,
  type Hit,
  simulateGame,
} from '../../src/evaluation/simulateGame.js'

const nothing = simulateGame(doNothingAgent, { maxTicks: 1 }, 'nothing')
/** A flight of ten seconds, in motion all the time. */
const flight = (what: Partial<GameMetrics>): GameMetrics => ({
  ...nothing,
  timeAlive: 10_000,
  timeMoving: 10_000,
  ...what,
})
const goal: Goal = { others: 0, rock: 1, ship: 2, second: 0, lasts: 0 }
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
    expect(score(0.1)).toBe(25)
    expect(score(0.2)).toBe(50)
    expect(score(1)).toBe(50)
  })

  it('counts hits for less when most shots miss', () => {
    const score = (shotsFired: number) =>
      scoreFlight(goal, flight({ hits: [rock, rock, rock], shotsFired }))
    expect(score(3)).toBe(150)
    expect(score(10)).toBeCloseTo(150)
    expect(score(20)).toBeCloseTo(75)
  })

  it('counts hits for less when the ship stands still most of the time', () => {
    const score = (timeMoving: number) =>
      scoreFlight(goal, flight({ hits: [rock], shotsFired: 1, timeMoving }))
    expect(score(0)).toBe(0)
    expect(score(3000)).toBeCloseTo(25)
    expect(score(6000)).toBeCloseTo(50)
    expect(score(10_000)).toBe(50)
  })

  it('counts hits for less when the ship crashes early', () => {
    const score = (seconds: number) =>
      scoreFlight(
        { ...goal, lasts: 30 },
        flight({
          hits: [rock],
          shotsFired: 1,
          timeAlive: seconds * 1000,
          timeMoving: seconds * 1000,
        })
      )
    expect(score(15)).toBe(25)
    expect(score(30)).toBe(50)
    expect(score(300)).toBe(50)
  })

  it('pays for time near another ship, without a single shot', () => {
    const pays = { ...goal, second: 10 }
    expect(scoreFlight(pays, flight({ timeNearShips: 3000 }))).toBe(30)
    expect(scoreFlight(pays, flight({ timeNearShips: 0 }))).toBe(0)
  })
})
