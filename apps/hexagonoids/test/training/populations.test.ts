import {
  createGame,
  startArena,
  startOverseer,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  clearLeague,
  sendEnvoys,
} from '../../src/components/hexagonoids/league/league'
import {
  crewsIn,
  crewsOf,
  goalOf,
  hasEnvoys,
  nextCrews,
} from '../../src/components/hexagonoids/training/populations'
import {
  COLONIES,
  COLONY_IDS,
} from '../../src/components/hexagonoids/worlds/colonies'
import { stubStorage } from '../helpers/storage'

const GOALS = ['hunter', 'miner', 'generalist']
const arena = (
  world: WorldId,
  population: 'current' | 'heroes' | 'fresh' = 'current'
) => ({ game: 'arena', world, population }) as const
const overseer = (world: WorldId) =>
  ({ game: 'overseer', world, population: 'current' }) as const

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
  it('is an envoy of each colony in the arena on Earth', () => {
    expect(crewsOf(arena('earth'))).toEqual(COLONY_IDS)
    expect(crewsOf(arena('earth', 'heroes'))).toEqual(COLONY_IDS)
    expect(nextCrews(arena('earth'), 3)).toEqual(COLONY_IDS.slice(0, 3))
  })

  it('is somebody new for each goal in a fresh one', () => {
    expect(hasEnvoys(arena('earth', 'fresh'))).toBe(false)
    expect(crewsOf(arena('earth', 'fresh'))).toEqual(GOALS)
    expect(nextCrews(arena('earth', 'fresh'), 2)).toEqual(GOALS.slice(0, 2))
  })

  it('is the population of Earth for its overseer', () => {
    expect(crewsOf(overseer('earth'))).toEqual(GOALS)
  })

  it('is the population of the world everywhere else', () => {
    for (const plan of [arena('moon'), arena('moon', 'fresh')]) {
      expect(crewsOf(plan)).toEqual(['moon'])
      expect(nextCrews(plan, 5)).toEqual(['moon'])
      expect(nextCrews(plan, 0)).toEqual([])
    }
    expect(crewsOf(overseer('jupiter'))).toEqual(['jupiter'])
  })
})

describe('who flies', () => {
  it('is known from the players, on Earth and elsewhere', () => {
    const { state, rng } = createGame({ seed: 'crews' })
    expect(crewsIn(state)).toEqual([])
    startArena(state, 'player-1', 4, rng)
    expect(crewsIn(state)).toEqual(GOALS)
    sendEnvoys(state)
    expect(crewsIn(state)).toEqual(COLONY_IDS.slice(0, 4))

    const moon = createGame({ seed: 'crews', world: worldOf('moon') })
    startOverseer(moon.state, 'player-1', 5, moon.rng)
    expect(crewsIn(moon.state)).toEqual(['moon'])
  })
})
