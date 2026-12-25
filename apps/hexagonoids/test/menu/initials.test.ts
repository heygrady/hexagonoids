import { describe, expect, it } from 'vite-plus/test'
import {
  type InitialsEntry,
  pressInitialsKey,
  SAVE_PLACE,
  startEntry,
} from '../../src/components/hexagonoids/menu/initials'
import type { MenuKey } from '../../src/components/hexagonoids/menu/routeKey'

const type = (word: string): MenuKey[] =>
  word.split('').map((letter) => ({ letter }))

function press(start: InitialsEntry, ...keys: MenuKey[]): InitialsEntry {
  return keys.reduce<InitialsEntry>((entry, key) => {
    const next = pressInitialsKey(entry, key)
    if (next === 'save') throw new Error('Saved too early')
    return next
  }, start)
}

const fresh = startEntry(null)

describe('typing', () => {
  it('fills the letters and then waits to be saved', () => {
    const entry = press(fresh, ...type('ZAP'))
    expect(entry).toEqual({ letters: 'ZAP', place: SAVE_PLACE })
    expect(pressInitialsKey(entry, 'choose')).toBe('save')
  })

  it('starts over when it goes on after the last letter', () => {
    expect(press(fresh, ...type('ZAPQ'))).toEqual({ letters: 'QAP', place: 1 })
  })

  it('goes back with Backspace', () => {
    expect(press(fresh, ...type('ZX'), 'erase', ...type('AP')).letters).toBe(
      'ZAP'
    )
  })
})

describe('up and down', () => {
  it('goes through the alphabet and round the ends', () => {
    expect(press(fresh, 'up', 'up').letters).toBe('CAA')
    expect(press(fresh, 'down').letters).toBe('ZAA')
    expect(press(fresh, 'down', 'up').letters).toBe('AAA')
  })

  it('changes one letter after another', () => {
    const entry = press(fresh, 'up', 'choose', 'down', 'right', 'up', 'right')
    expect(entry).toEqual({ letters: 'BZB', place: SAVE_PLACE })
  })
})

describe('the initials from last time', () => {
  const again = startEntry('MAX')

  it('take one press to save', () => {
    expect(pressInitialsKey(again, 'choose')).toBe('save')
  })

  it('can be changed or typed over', () => {
    expect(press(again, 'up', 'up').letters).toBe('NAX')
    expect(press(again, ...type('ZAP')).letters).toBe('ZAP')
  })
})

it('stays between the first letter and Save', () => {
  expect(press(fresh, 'left', 'left').place).toBe(0)
  expect(press(startEntry('MAX'), 'right').place).toBe(SAVE_PLACE)
})
