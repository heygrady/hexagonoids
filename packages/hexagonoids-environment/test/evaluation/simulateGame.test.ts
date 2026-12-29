import { describe, expect, it } from 'vite-plus/test'

import { doNothingAgent } from '../../src/agents/doNothingAgent.js'
import { randomAgent } from '../../src/agents/randomAgent.js'
import type { AgentFn } from '../../src/agents/types.js'
import { simulateGame } from '../../src/evaluation/simulateGame.js'
import { WasmSimulation } from '../../src/native/wasmSimulation.js'

const hold =
  (buttons: Partial<ReturnType<AgentFn>>): AgentFn =>
  () => ({ left: false, right: false, thrust: false, fire: false, ...buttons })

describe('simulateGame', () => {
  it('gives the same game for the same seed', () => {
    const play = (seed: string) =>
      simulateGame(randomAgent, { maxTicks: 300 }, seed)

    expect(play('a')).toEqual(play('a'))
    expect(play('b')).not.toEqual(play('a'))
  })

  it('plays until the last ship is gone', () => {
    const whole = simulateGame(randomAgent, {}, 'whole')
    expect(whole.deaths).toBe(4)
    expect(whole.timeAlive).toBeGreaterThan(0)
  })

  it('can stop at the first crash', () => {
    const one = simulateGame(randomAgent, { spareShips: 0 }, 'whole')
    expect(one.deaths).toBe(1)
    expect(one.aliveFrames).toBe(one.elapsedTicks)
    expect(one.elapsedTicks).toBeLessThan(
      simulateGame(randomAgent, {}, 'whole').elapsedTicks
    )
  })

  it('stops when time runs out', () => {
    const metrics = simulateGame(doNothingAgent, { maxTicks: 10 }, 'short')
    expect(metrics.elapsedTicks).toBe(10)
    expect(metrics.timeAlive).toBeCloseTo(330)
    expect(metrics.deaths).toBe(0)
  })

  it('counts buttons, shots and distance', () => {
    const still = simulateGame(doNothingAgent, { maxTicks: 100 }, 'count')
    expect(still.shotsFired).toBe(0)
    expect(still.distanceTraveled).toBe(0)

    const flown = simulateGame(
      hold({ thrust: true, fire: true, left: true }),
      { maxTicks: 30 },
      'count'
    )
    expect(flown.aliveFrames).toBe(30)
    expect(flown.thrustFrames).toBe(30)
    expect(flown.fireFrames).toBe(30)
    expect(flown.leftFrames).toBe(30)
    expect(flown.rightFrames).toBe(0)
    expect(flown.shotsFired).toBeGreaterThan(1)
    expect(flown.distanceTraveled).toBeGreaterThan(0)
  })

  it('counts the shots that are in the air at the last crash', () => {
    const dtMs = 1000 / 30
    const spin = { left: true, right: false, thrust: false, fire: true }
    let more = 0
    for (let i = 0; i < 100 && more === 0; i++) {
      // The same game, scored at the moment of the last crash
      const sim = WasmSimulation.create({
        seed: `last-${i}`,
        personId: 'player-1',
      })
      try {
        sim.startArena(0)
        sim.setPlayerLives('player-1', 0)
        while (sim.state.endedAt === null) {
          sim.tick({ 'player-1': spin }, dtMs)
        }
        const score = sim.state.players.get('player-1')?.score ?? 0

        const metrics = simulateGame(
          () => spin,
          { maxTicks: 100_000, dtMs, spareShips: 0 },
          `last-${i}`
        )
        expect(metrics.timeAlive).toBe(sim.state.now)
        expect(metrics.score).toBeGreaterThanOrEqual(score)
        if (metrics.score > score) more++
      } finally {
        sim.dispose()
      }
    }
    expect(more).toBeGreaterThan(0)
  })

  it('flies as an opponent in the arena, and counts only its own hits', () => {
    const fly = (maxTicks: number) =>
      simulateGame(
        hold({ fire: true, left: true }),
        { others: 5, spareShips: 20, maxTicks },
        'arena-hits'
      )
    // The agent comes in after a moment, like any opponent.
    expect(fly(30).aliveFrames).toBe(0)
    const flown = fly(12000)
    expect(flown.aliveFrames).toBeGreaterThan(300)
    expect(flown.deaths).toBeGreaterThan(1)
    expect(new Set(flown.hits.map(({ what }) => what))).toEqual(
      new Set(['rock', 'ship'])
    )
    expect(flown.hits.reduce((sum, { points }) => sum + points, 0)).toBe(
      flown.score
    )
    expect(flown).toEqual(fly(12000))
  })

  it('can push each new ship of the agent, alone and among others', () => {
    for (const others of [0, 2]) {
      const config = { others, spareShips: 3, maxTicks: 4000 }
      const flown = (startSpeed: number) =>
        simulateGame(doNothingAgent, { ...config, startSpeed }, 'push')
      expect(flown(0).distanceTraveled).toBe(0)
      const { deaths, distanceTraveled, timeMoving } = flown(0.5)
      expect(deaths).toBeGreaterThan(0)
      expect(distanceTraveled).toBeGreaterThan(1)
      // Friction stops a ship that does nothing.
      expect(timeMoving).toBeGreaterThan(0)
      expect(timeMoving).toBeLessThan((deaths + 1) * 4000)
    }
  })

  it('stops when `isOver` says so', () => {
    const { score, elapsedTicks } = simulateGame(
      randomAgent,
      { isOver: ({ hits }, { now }) => hits.length > 1 || now > 60_000 },
      'over'
    )
    expect(score).toBeGreaterThan(0)
    const whole = simulateGame(randomAgent, {}, 'over')
    expect(elapsedTicks).toBeLessThan(whole.elapsedTicks)
  })

  it('says how long the ship moved', () => {
    const { timeMoving } = simulateGame(
      hold({ thrust: true }),
      { maxTicks: 60 },
      'moving'
    )
    expect(timeMoving).toBeGreaterThan(1000)
    expect(timeMoving).toBeLessThan(60 * 33)
  })
})
