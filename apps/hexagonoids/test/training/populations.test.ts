import { worldOf } from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  clearLeague,
  sendEnvoys,
} from '../../src/components/hexagonoids/league/league'
import {
  crewsIn,
  crewsOf,
  goalOf,
  nextCrews,
} from '../../src/components/hexagonoids/training/populations'
import {
  COLONIES,
  COLONY_IDS,
} from '../../src/components/hexagonoids/worlds/colonies'
import { stubStorage } from '../helpers/storage'

const GOALS = ['hunter', 'miner', 'generalist']
beforeEach(() => {
  stubStorage(new Map())
  clearLeague()
})

it('has a colony for each opponent that there can be, and each goal several times', () => {
  expect(COLONY_IDS).toHaveLength(10)
  const goals = COLONY_IDS.map(goalOf)
  for (const goal of GOALS) {
    expect(goals.filter((each) => each === goal).length).toBeGreaterThan(2)
  }
  // Whoever flies the same ship has another goal, or is far away on the journey.
  const looks = COLONY_IDS.map((id) => COLONIES[id].look)
  for (const [i, look] of looks.entries()) {
    expect(looks.slice(i + 1, i + 3)).not.toContain(look)
  }
})

describe('who can fly', () => {
  it('is an envoy of each colony in the arena, on every world', () => {
    for (const world of ['home', 'pale'] as const) {
      expect(crewsOf('arena', world)).toEqual(COLONY_IDS)
      expect(nextCrews('arena', world, 3)).toEqual(COLONY_IDS.slice(0, 3))
      expect(nextCrews('arena', world, 0)).toEqual([])
    }
  })

  it('uses colony envoys on Home in Watch mode, and the local population on colonies and campaigns', () => {
    expect(crewsOf('overseer', 'home')).toEqual(COLONY_IDS)
    expect(nextCrews('overseer', 'home', 24)).toEqual(COLONY_IDS)
    expect(crewsOf('overseer', 'magnus')).toEqual(['magnus'])
    expect(nextCrews('overseer', 'magnus', 30)).toEqual(['magnus'])
    expect(crewsOf('campaign', 'pale')).toEqual(['pale'])
  })
})

describe('who flies', () => {
  it('is known from the players, on Home and elsewhere', () => {
    const sim = WasmSimulation.create({ seed: 'crews', personId: 'player-1' })
    expect(crewsIn(sim.state)).toEqual([])
    sim.startArena(4)
    expect(crewsIn(sim.state)).toEqual(GOALS)
    sendEnvoys(sim.state)
    expect(crewsIn(sim.state)).toEqual(COLONY_IDS.slice(0, 4))
    sim.dispose()

    const pale = WasmSimulation.create({
      seed: 'crews',
      world: worldOf('pale'),
      personId: 'player-1',
    })
    pale.handle.startOverseer(16, 5)
    pale.syncState()
    expect(crewsIn(pale.state)).toEqual(['pale'])
    pale.dispose()
  })
})
