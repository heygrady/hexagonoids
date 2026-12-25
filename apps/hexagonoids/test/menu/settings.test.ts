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
  expect(loadSettings()).toEqual({ sound: true, opponents: 4 })
  saveSettings({ sound: false, opponents: 7 })
  expect(loadSettings()).toEqual({ sound: false, opponents: 7 })
})

it.each([
  '{',
  'null',
  '{"sound":"loud"}',
  '{"opponents":1}',
  '{"opponents":50}',
  '{"opponents":2.5}',
  '{"opponents":"3"}',
])('reads %j as sound on and four opponents', (text) => {
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual({ sound: true, opponents: 4 })
})

it('keeps what is good', () => {
  stubStorage(new Map([[SETTINGS_KEY, '{"sound":false}']]))
  expect(loadSettings()).toEqual({ sound: false, opponents: 4 })
})

it('works when storage is blocked', () => {
  blockStorage()
  expect(() => saveSettings({ sound: false, opponents: 3 })).not.toThrow()
  expect(loadSettings()).toEqual({ sound: true, opponents: 4 })
})
