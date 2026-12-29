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
  ships: 'high',
  overseerRocks: 'high',
  campaignRocks: 'high',
  campaignShips: 'med',
  meteredFire: false,
  difficulty: 'normal',
  evolution: true,
  pilots: 'current',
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
    ships: 'low',
    overseerRocks: 'low',
    campaignRocks: 'max',
    campaignShips: 'high',
    meteredFire: true,
    difficulty: 'hard',
    evolution: false,
    pilots: 'heroes',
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
  '{"evolution":"yes"}',
  '{"pilots":"robots"}',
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

it('keeps what is good and migrates legacy ship counts', () => {
  const text = '{"sound":false,"rocks":12,"ships":"10"}'
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual({ ...FIRST, sound: false, ships: 'low' })

  stubStorage(new Map([[SETTINGS_KEY, '{"ships":"30"}']]))
  expect(loadSettings().ships).toBe('med')

  stubStorage(new Map([[SETTINGS_KEY, '{"ships":"60"}']]))
  expect(loadSettings().ships).toBe('max')
})

it('has more rock for a max crowd of ships, but no swarm', () => {
  const levels = ['low', 'medium', 'high', 'max'] as const
  for (const ships of ['low', 'med', 'high'] as const) {
    expect(levels.map((level) => rocksOfWorld(ships, level))).toEqual([
      24, 42, 96, 144,
    ])
  }
  expect(levels.map((level) => rocksOfWorld('max', level))).toEqual([
    34, 59, 96, 144,
  ])
})

it('works when storage is blocked', () => {
  blockStorage()
  expect(() => saveSettings({ ...FIRST, sound: false })).not.toThrow()
  expect(loadSettings()).toEqual(FIRST)
})

it('balances ships by territory per ship across Ultima, Pale, Home, and Magnus', () => {
  const [ultima, pale, magnus] = [
    worldOf('ultima'),
    worldOf('pale'),
    worldOf('magnus'),
  ]
  const ships = (['low', 'med', 'high', 'max'] as const).map((level) =>
    [ultima, pale, HOME, magnus].map((world) => shipsOn(world, level))
  )
  expect(ships).toEqual([
    [2, 2, 8, 26],
    [3, 4, 16, 53],
    [5, 6, 24, 79],
    [7, 10, 36, 96],
  ])
})
