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
  expect(loadSettings()).toEqual({ sound: true })
  saveSettings({ sound: false })
  expect(loadSettings()).toEqual({ sound: false })
})

it.each(['{', 'null', '{"sound":"loud"}'])('reads %j as sound on', (text) => {
  stubStorage(new Map([[SETTINGS_KEY, text]]))
  expect(loadSettings()).toEqual({ sound: true })
})

it('works when storage is blocked', () => {
  blockStorage()
  expect(() => saveSettings({ sound: false })).not.toThrow()
  expect(loadSettings()).toEqual({ sound: true })
})
