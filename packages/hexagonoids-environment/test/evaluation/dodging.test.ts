import { createRulePilot } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { type CloseCall, getsAway } from '../../src/evaluation/dodging.js'
import {
  type CreatePilot,
  flyTogether,
} from '../../src/evaluation/flyTogether.js'

const DT = 33
const keys = { left: false, right: false, thrust: false, fire: false }
const nothing: CreatePilot = () => ({ fly: () => keys })
const ruleBased: CreatePilot = ({ rng }) => createRulePilot(rng)

/** The close calls of ships that nobody flies. */
const collect = (): CloseCall[] => {
  const calls: CloseCall[] = []
  for (let world = 0; world < 4; world++) {
    flyTogether(Array(10).fill(nothing), 6, `calls-${world}`, {
      onCloseCall: (call) => calls.push(call),
    })
  }
  return calls
}
const calls = collect()

describe('close calls', () => {
  it('begin while the ship still flies, with rocks near it', () => {
    expect(calls.length).toBeGreaterThan(20)
    for (const { playerId, copy } of calls) {
      const player = copy.state.players.get(playerId)
      expect(player?.alive).toBe(true)
      expect(copy.state.ships.has(player?.shipId ?? '')).toBe(true)
      expect(copy.state.rocks.size).toBeGreaterThan(0)
    }
  })

  it('end in a crash again when nobody flies', () => {
    const lost = calls.filter((call) => !getsAway(nothing, call, DT))
    expect(lost.length / calls.length).toBeGreaterThan(0.9)
  })

  it('can be survived', () => {
    const lost = calls.filter((call) => !getsAway(ruleBased, call, DT))
    expect(lost.length / calls.length).toBeLessThan(0.1)
  })

  it('stay as they are, whoever flies them', () => {
    const [call] = calls
    if (call === undefined) throw new Error('No close call')
    const before = JSON.stringify([...call.copy.state.rocks])
    getsAway(ruleBased, call, DT)
    expect(JSON.stringify([...call.copy.state.rocks])).toBe(before)
  })

  it('do not change the world that they come from', () => {
    const fly = (config = {}) => flyTogether([nothing], 4, 'same', config)
    expect(fly({ onCloseCall: () => undefined })).toEqual(fly())
  })

  it('captures enemy-bullet collisions as close calls even with zero rocks', () => {
    const bulletCalls: CloseCall[] = []
    for (let world = 0; world < 4; world++) {
      flyTogether(Array(10).fill(ruleBased), 6, `bullet-calls-${world}`, {
        globeRocks: 0,
        maxTicks: 900,
        onCloseCall: (call) => bulletCalls.push(call),
      })
    }
    expect(bulletCalls.length).toBeGreaterThan(0)
    for (const { playerId, copy } of bulletCalls) {
      const player = copy.state.players.get(playerId)
      expect(player?.alive).toBe(true)
      expect(copy.state.ships.has(player?.shipId ?? '')).toBe(true)
      expect(copy.state.rocks.size).toBe(0)
    }
  })
})
