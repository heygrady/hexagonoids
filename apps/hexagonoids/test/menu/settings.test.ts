import { afterEach, expect, it, vi } from 'vite-plus/test'

import {
  type GameSettings,
  loadSettings,
  saveSettings,
  SETTINGS_KEY,
} from '../../src/components/hexagonoids/menu/settings'
import { blockStorage, stubStorage } from '../helpers/storage'

/** As the game is before the player changes anything. */
const FIRST: GameSettings = {
  sound: true,
  opponents: 8,
  rocks: 'medium',
  population: 'current',
  ships: '30',
  overseerRocks: 'medium',
  lastGame: 'play',
}

afterEach(() => vi.unstubAllGlobals())

it('remembers what the player changes', () => {
  stubStorage()
  expect(loadSettings()).toEqual(FIRST)
  const changed: GameSettings = {
    sound: false,
    opponents: 1,
    rocks: 'high',
    population: 'fresh',
    ships: '10',
    overseerRocks: 'low',
    lastGame: 'overseer',
  }
  saveSettings(changed)
  expect(loadSettings()).toEqual(changed)
})

it.each([
  '{',
  'null',
  '{"sound":"loud"}',
  '{"opponents":0}',
  '{"opponents":11}',
  '{"opponents":2.5}',
  '{"opponents":"3"}',
  '{"rocks":12}',
  '{"rocks":"toString"}',
  '{"population":"old"}',
  '{"ships":30}',
  '{"ships":"40"}',
  '{"overseerRocks":"none"}',
  '{"lastGame":"chess"}',
])('reads %j as if nothing was saved', (text) => {
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual(FIRST)
})

it('keeps what is good', () => {
  const text = '{"sound":false,"rocks":12,"population":"heroes"}'
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual({
    ...FIRST,
    sound: false,
    population: 'heroes',
  })
})

it('works when storage is blocked', () => {
  blockStorage()
  expect(() => saveSettings({ ...FIRST, sound: false })).not.toThrow()
  expect(loadSettings()).toEqual(FIRST)
})
