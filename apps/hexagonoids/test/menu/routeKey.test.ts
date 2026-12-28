import { describe, expect, it } from 'vite-plus/test'
import {
  type KeyPress,
  routeKey,
} from '../../src/components/hexagonoids/menu/routeKey'
import {
  type ScreenState,
  screenAt,
} from '../../src/components/hexagonoids/menu/screenState'

const route = (
  screen: ScreenState,
  key: string,
  press: Partial<KeyPress> = {},
  now = 0
) =>
  routeKey(
    screen,
    {
      key,
      repeat: false,
      since: now,
      shortcut: false,
      elsewhere: false,
      onMap: false,
      ...press,
    },
    now
  )

const title = screenAt('title')
const playing = screenAt('playing')
const initials: ScreenState = { ...title, sub: 'initials' }

describe('during a game', () => {
  it.each(['ArrowLeft', 'd', 'W', ' '])('%j flies the ship', (key) => {
    expect(route(playing, key)).toEqual({ to: 'ship' })
    expect(route(screenAt('tool'), key)).toEqual({ to: 'ship' })
  })

  it('leaves every other key to the page', () => {
    for (const key of ['Tab', 'm', 'O', 'F5']) {
      expect(route(playing, key)).toEqual({ to: 'page' })
    }
    // Only the arena has a board that Enter can end.
    for (const screen of [screenAt('tool'), screenAt('playing', 'overseer')]) {
      expect(route(screen, 'Enter')).toEqual({ to: 'page' })
    }
  })

  it('ends the board of the arena with Enter, once for each press', () => {
    expect(route(playing, 'Enter')).toEqual({ to: 'skip-board' })
    expect(route(playing, 'Enter', { repeat: true })).toEqual({ to: 'nobody' })
    expect(route(playing, ' ')).toEqual({ to: 'ship' })
    expect(route(playing, 'Escape')).toEqual({ to: 'back' })
  })

  it('ignores a key that has been down since the menu', () => {
    expect(route(playing, ' ', { repeat: true })).toEqual({ to: 'nobody' })
  })

  it.each(['v', 'V'])('%j changes the view, once for each press', (key) => {
    expect(route(playing, key)).toEqual({ to: 'view' })
    expect(route(screenAt('tool'), key)).toEqual({ to: 'view' })
    expect(route(playing, key, { repeat: true })).toEqual({ to: 'nobody' })
    expect(route(playing, key, { shortcut: true })).toEqual({ to: 'page' })
    expect(route(title, key)).toEqual({ to: 'page' })
    expect(route(screenAt('paused'), key)).toEqual({ to: 'page' })
  })

  it('ignores flight keys in Watch mode when not on the map, while keeping V and Escape', () => {
    const watching = screenAt('playing', 'overseer')
    for (const key of ['ArrowLeft', 'd', 'W', ' ']) {
      expect(route(watching, key)).toEqual({ to: 'nobody' })
    }
    expect(route(watching, 'v')).toEqual({ to: 'view' })
    expect(route(watching, 'Escape')).toEqual({ to: 'back' })
  })

  it('flies from world to world on the map', () => {
    const go = (key: string, press: Partial<KeyPress> = {}) =>
      route(screenAt('playing', 'overseer'), key, { onMap: true, ...press })
    for (const key of ['ArrowLeft', 'a']) {
      expect(go(key)).toEqual({ to: 'map', go: 'left' })
    }
    for (const key of ['ArrowRight', 'd']) {
      expect(go(key)).toEqual({ to: 'map', go: 'right' })
    }
    for (const key of ['ArrowUp', 'w']) {
      expect(go(key)).toEqual({ to: 'map', go: 'down' })
    }
    expect(go('ArrowRight', { repeat: true })).toEqual({ to: 'nobody' })
    expect(go(' ')).toEqual({ to: 'nobody' })
    expect(go('v')).toEqual({ to: 'view' })
    expect(go('Escape')).toEqual({ to: 'back' })
    expect(go('Tab')).toEqual({ to: 'page' })
  })

  it('leaves browser shortcuts alone', () => {
    expect(route(playing, 's', { shortcut: true })).toEqual({ to: 'page' })
  })
})

describe('in a menu', () => {
  it.each([
    ['ArrowUp', 'up'],
    ['w', 'up'],
    ['ArrowDown', 'down'],
    ['S', 'down'],
    ['Enter', 'choose'],
    [' ', 'choose'],
  ])('%j means %s', (key, meaning) => {
    expect(route(title, key)).toEqual({ to: 'menu', key: meaning })
  })

  it('counts a held key once, except for moving', () => {
    const held = { repeat: true }
    expect(route(title, ' ', held)).toEqual({ to: 'nobody' })
    expect(route(title, 'Escape', held)).toEqual({ to: 'nobody' })
    expect(route(title, 'ArrowDown', held).to).toBe('menu')
  })

  it('leaves the keys of a link on the page to that link', () => {
    expect(route(title, 'Enter', { elsewhere: true }).to).toBe('page')
  })
})

describe('right after a game', () => {
  const over: ScreenState = {
    ...initials,
    quietUntil: 1000,
    lockedUntil: 4000,
  }

  it.each([
    ['Escape', 1000],
    [' ', 4000],
    ['Enter', 4000],
    ['ArrowUp', 4000],
    ['w', 4000],
  ])('%j counts from %i on', (key, from) => {
    expect(route(over, key, {}, from - 1)).toEqual({ to: 'nobody' })
    expect(route(over, key, {}, from).to).toBe('menu')
  })

  it('wants a new press of a key that has been held since the game', () => {
    const held = { repeat: true, since: 3999 }
    expect(route(over, 'ArrowUp', held, 9000)).toEqual({ to: 'nobody' })
    const again = { repeat: true, since: 4000 }
    expect(route(over, 'ArrowUp', again, 9000).to).toBe('menu')
  })
})

describe('on the initials screen', () => {
  it('types letters, also those that do something in flight', () => {
    expect(route(initials, 'w')).toEqual({ to: 'menu', key: { letter: 'W' } })
    expect(route(initials, 'v')).toEqual({ to: 'menu', key: { letter: 'V' } })
    expect(route(initials, 'Q')).toEqual({ to: 'menu', key: { letter: 'Q' } })
  })

  it.each(['1', 'é', 'Shift'])('has no use for %j', (key) => {
    expect(route(initials, key)).toEqual({ to: 'page' })
  })

  it('saves with Escape, so the score is never lost', () => {
    expect(route(initials, 'Escape')).toEqual({ to: 'menu', key: 'leave' })
  })
})
