import { PLAYER_STARTING_LIVES } from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

import {
  addPoints,
  clearLeague,
  LEAGUE_KEY,
  loseShip,
  nextEnvoys,
  rowOf,
  sendEnvoys,
  TURNS,
} from '../../src/components/hexagonoids/league/league'
import {
  COLONY_IDS,
  type ColonyId,
} from '../../src/components/hexagonoids/worlds/colonies'
import { stubStorage } from '../helpers/storage'

const SHIPS = PLAYER_STARTING_LIVES + 1

let stored: Map<string, string>
/** The next call reads what is saved, as on a new page. */
const reopen = () => {
  const saved = new Map(stored)
  clearLeague()
  for (const [key, value] of saved) stored.set(key, value)
}

beforeEach(() => {
  stored = new Map()
  stubStorage(stored)
  clearLeague()
})
afterEach(() => vi.unstubAllGlobals())

/** Which worlds the opponents of a new game are from. */
function play(opponents: number): string[] {
  const sim = WasmSimulation.create({ seed: 'league', personId: 'player-1' })
  sim.startArena(opponents)
  sendEnvoys(sim.state)
  const [person, ...others] = [...sim.state.players.values()]
  expect(person?.from).toBe('home')
  sim.dispose()
  return others.map(({ from }) => from)
}

/** A turn of four ships, with all of its points at the start. */
const turn = (world: ColonyId, points: number) => {
  addPoints(world, points)
  return Array.from({ length: SHIPS }, () => loseShip(world))
}

it('sends the colonies that have waited longest', () => {
  expect(nextEnvoys(3)).toEqual(COLONY_IDS.slice(0, 3))
  expect(play(8)).toEqual(COLONY_IDS.slice(0, 8))
  const second = play(8)
  expect(second).toEqual([...COLONY_IDS.slice(8), ...COLONY_IDS.slice(0, 6)])
  reopen()
  expect(play(1)).toEqual([COLONY_IDS[6]])
  expect(new Set(play(10))).toEqual(new Set(COLONY_IDS))
})

it('counts the points of four ships as a turn, also in more than one visit', () => {
  addPoints('rust', 100)
  expect(loseShip('rust')).toBeUndefined()
  addPoints('rust', 250)
  expect(loseShip('rust')).toBeUndefined()
  addPoints('ultima', 5000)
  expect(rowOf('rust')).toEqual({ turns: 0, middle: undefined })

  reopen()
  expect(loseShip('rust')).toBeUndefined()
  addPoints('rust', 50)
  expect(loseShip('rust')).toBe(400)
  expect(rowOf('rust')).toEqual({ turns: 1, middle: 400 })
  expect(rowOf('ultima')).toEqual({ turns: 0, middle: undefined })
  // The next turn starts from nothing.
  expect(turn('rust', 0).at(-1)).toBe(0)
})

it('goes by the middle one of the last turns', () => {
  for (const points of [100, 9000, 300]) turn('brim', points)
  expect(rowOf('brim')).toEqual({ turns: 3, middle: 300 })
  turn('brim', 500)
  expect(rowOf('brim')).toEqual({ turns: 4, middle: 400 })
  for (let i = 0; i < TURNS; i++) turn('brim', 1000)
  expect(rowOf('brim')).toEqual({ turns: TURNS, middle: 1000 })
})

it.each([
  ['nothing that it knows', '{"line":7,"standings":[]}'],
  ['no JSON', '{'],
  [
    'odd worlds and points',
    '{"line":["home","ultima","ultima"],"standings":{"rust":{"turns":[1,"2",-3,null],"lost":-1},"home":{}}}',
  ],
])('starts again with %s', (_what, text) => {
  stored.set(LEAGUE_KEY, text)
  reopen()
  expect(new Set(nextEnvoys(20))).toEqual(new Set(COLONY_IDS))
  expect(nextEnvoys(20)).toHaveLength(COLONY_IDS.length)
  expect(turn('rust', 10).at(-1)).toBe(10)
})

it('keeps readable data, without what is not needed', () => {
  play(2)
  turn('pale', 700)
  const saved = JSON.parse(stored.get(LEAGUE_KEY) ?? '')
  expect(saved.line.slice(-2)).toEqual(COLONY_IDS.slice(0, 2))
  expect(saved.standings.pale).toEqual({ turns: [700], points: 0, lost: 0 })
})

it('also works while the browser blocks storage', () => {
  vi.stubGlobal('localStorage', undefined)
  clearLeague()
  expect(play(8)).not.toEqual(play(8))
  expect(turn('rust', 10).at(-1)).toBe(10)
  expect(rowOf('rust').middle).toBe(10)
})
