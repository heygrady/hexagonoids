import { afterEach, expect, it, vi } from 'vite-plus/test'
import {
  loadSettings,
  saveSettings,
  SETTINGS_KEY,
} from '../../src/components/hexagonoids/menu/settings'
import { blockStorage, stubStorage } from '../helpers/storage'

afterEach(() => vi.unstubAllGlobals())

it('has sound on until the player turns it off, and remembers that', () => {
  stubStorage()
  expect(loadSettings()).toEqual({ sound: true, opponents: 4, rocks: 8 })
  saveSettings({ sound: false, opponents: 7, rocks: 12 })
  expect(loadSettings()).toEqual({ sound: false, opponents: 7, rocks: 12 })
})

it.each([
  '{',
  'null',
  '{"sound":"loud"}',
  '{"opponents":1}',
  '{"opponents":50}',
  '{"opponents":2.5}',
  '{"opponents":"3"}',
  '{"rocks":3}',
  '{"rocks":17}',
])('reads %j as sound on, four opponents and eight rocks', (text) => {
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual({ sound: true, opponents: 4, rocks: 8 })
})

it('keeps what is good', () => {
  stubStorage(new Map([[SETTINGS_KEY, '{"sound":false}']]))
  expect(loadSettings()).toEqual({ sound: false, opponents: 4, rocks: 8 })
})

it('works when storage is blocked', () => {
  blockStorage()
  expect(() =>
    saveSettings({ sound: false, opponents: 3, rocks: 8 })
  ).not.toThrow()
  expect(loadSettings()).toEqual({ sound: true, opponents: 4, rocks: 8 })
})
