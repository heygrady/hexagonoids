import { describe, expect, it } from 'vite-plus/test'
import {
  AGAIN_PLACE,
  BACK_PLACE,
  type InitialsEntry,
  pressInitialsKey,
  startEntry,
} from '../../src/components/hexagonoids/menu/initials'
import type { MenuKey } from '../../src/components/hexagonoids/menu/routeKey'

const type = (word: string): MenuKey[] =>
  word.split('').map((letter) => ({ letter }))

function press(start: InitialsEntry, ...keys: MenuKey[]): InitialsEntry {
  return keys.reduce<InitialsEntry>((entry, key) => {
    const next = pressInitialsKey(entry, key)
    if (typeof next === 'string') throw new Error('Saved too early')
    return next
  }, start)
}

const fresh = startEntry(null)

describe('typing', () => {
  it('fills the letters, and then one press plays again', () => {
    const entry = press(fresh, ...type('ZAP'))
    expect(entry).toMatchObject({ letters: 'ZAP', place: AGAIN_PLACE })
    expect(pressInitialsKey(entry, 'choose')).toBe('again')
  })

  it('starts over when it goes on after the last letter', () => {
    expect(press(fresh, ...type('ZAPQ'))).toMatchObject({
      letters: 'QAP',
      place: 1,
    })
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
    expect(entry).toMatchObject({ letters: 'BZB', place: AGAIN_PLACE })
  })
})

it.each([null, 'MAX'])('one press plays again, with %s from last time', (l) => {
  expect(pressInitialsKey(startEntry(l), 'choose')).toBe('again')
})

it('lets the initials from last time be changed or typed over', () => {
  const again = startEntry('MAX')
  expect(press(again, 'up', 'up').letters).toBe('NAX')
  expect(press(again, ...type('ZAP')).letters).toBe('ZAP')
})

it('goes back from the last row, and with Escape from everywhere', () => {
  const start = startEntry('MAX')
  expect(pressInitialsKey(press(start, 'down'), 'choose')).toBe('back')
  expect(pressInitialsKey(press(start, 'down', 'up'), 'choose')).toBe('again')
  expect(pressInitialsKey(start, 'leave')).toBe('back')
  expect(pressInitialsKey(fresh, 'leave')).toBe('back')
})

it('stays between the first letter and the last row', () => {
  expect(press(fresh, 'left', 'left').place).toBe(0)
  const last = press(startEntry('MAX'), 'right', 'right', 'down')
  expect(last.place).toBe(BACK_PLACE)
  expect(press(last, 'left').place).toBe(2)
})
