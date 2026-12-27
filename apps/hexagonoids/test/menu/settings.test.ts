import { HOME, worldOf } from '@heygrady/hexagonoids-engine'
import { afterEach, expect, it, vi } from 'vite-plus/test'

import {
  type GameSettings,
  loadSettings,
  rocksOfWorld,
  saveSettings,
  SETTINGS_KEY,
  shipsOn,
} from '../../src/components/hexagonoids/menu/settings'
import { blockStorage, stubStorage } from '../helpers/storage'

/** As the game is before the player changes anything. */
const FIRST: GameSettings = {
  sound: true,
  soundVolume: 10,
  music: true,
  musicVolume: 8,
  arenaWorld: 'home',
  opponents: 8,
  rocks: 'medium',
  ships: '30',
  overseerRocks: 'medium',
  campaignRocks: 'high',
  lastGame: 'arena',
}

afterEach(() => vi.unstubAllGlobals())

it('remembers what the player changes', () => {
  stubStorage()
  expect(loadSettings()).toEqual(FIRST)
  const changed: GameSettings = {
    sound: false,
    soundVolume: 4,
    music: false,
    musicVolume: 6,
    arenaWorld: 'rust',
    opponents: 0,
    rocks: 'high',
    ships: '10',
    overseerRocks: 'low',
    campaignRocks: 'max',
    lastGame: 'overseer',
  }
  saveSettings(changed)
  expect(loadSettings()).toEqual(changed)
})

it.each([
  '{',
  'null',
  '{"sound":"loud"}',
  '{"music":1}',
  '{"opponents":-1}',
  '{"opponents":11}',
  '{"opponents":2.5}',
  '{"opponents":"3"}',
  '{"rocks":12}',
  '{"rocks":"toString"}',
  '{"arenaWorld":"earth"}',
  // A choice that there was once.
  '{"population":"heroes"}',
  '{"ships":30}',
  '{"ships":"20"}',
  '{"overseerRocks":"none"}',
  '{"campaignRocks":7}',
  '{"lastGame":"chess"}',
  // A game that there was once.
  '{"lastGame":"play"}',
])('reads %j as if nothing was saved', (text) => {
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual(FIRST)
})

it('keeps what is good', () => {
  const text = '{"sound":false,"rocks":12,"ships":"10"}'
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual({ ...FIRST, sound: false, ships: '10' })
})

it('has more rock for a crowd of ships, but no swarm', () => {
  const levels = ['low', 'medium', 'high', 'max'] as const
  for (const ships of ['10', '30'] as const) {
    expect(levels.map((level) => rocksOfWorld(ships, level))).toEqual([
      20, 32, 80, 128,
    ])
  }
  expect(levels.map((level) => rocksOfWorld('60', level))).toEqual([
    28, 45, 80, 128,
  ])
})

it('works when storage is blocked', () => {
  blockStorage()
  expect(() => saveSettings({ ...FIRST, sound: false })).not.toThrow()
  expect(loadSettings()).toEqual(FIRST)
})

it('takes the ships of the overseer as they are on Home, and fewer on a small world', () => {
  const [pale, magnus] = [worldOf('pale'), worldOf('magnus')]
  const ships = (['10', '30', '60'] as const).map((chosen) =>
    [HOME, pale, magnus].map((world) => shipsOn(world, chosen))
  )
  expect(ships).toEqual([
    [10, 3, 33],
    [30, 8, 60],
    [60, 16, 60],
  ])
})
