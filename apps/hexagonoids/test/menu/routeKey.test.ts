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
    { key, repeat: false, shortcut: false, elsewhere: false, ...press },
    now
  )

const title = screenAt('title')
const playing = screenAt('playing')
const initials: ScreenState = { ...screenAt('game-over'), sub: 'initials' }

describe('during a game', () => {
  it.each(['ArrowLeft', 'd', 'W', ' '])('%j flies the ship', (key) => {
    expect(route(playing, key)).toEqual({ to: 'ship' })
    expect(route(screenAt('tool'), key)).toEqual({ to: 'ship' })
  })

  it('leaves every other key to the page', () => {
    for (const key of ['Enter', 'Tab', 'm', 'O', 'F5']) {
      expect(route(playing, key)).toEqual({ to: 'page' })
    }
  })

  it('ignores a key that has been down since the menu', () => {
    expect(route(playing, ' ', { repeat: true })).toEqual({ to: 'nobody' })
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
  const over: ScreenState = { ...screenAt('game-over'), quietUntil: 1000 }

  it.each([' ', 'Enter', 'Escape'])('%j waits a moment', (key) => {
    expect(route(over, key, {}, 999)).toEqual({ to: 'nobody' })
    expect(route(over, key, {}, 1000).to).not.toBe('nobody')
  })
})

describe('on the initials screen', () => {
  it('types letters, also those that fly the ship', () => {
    expect(route(initials, 'w')).toEqual({ to: 'menu', key: { letter: 'W' } })
    expect(route(initials, 'Q')).toEqual({ to: 'menu', key: { letter: 'Q' } })
  })

  it.each(['1', 'é', 'Shift'])('has no use for %j', (key) => {
    expect(route(initials, key)).toEqual({ to: 'page' })
  })

  it('saves with Escape, so the score is never lost', () => {
    expect(route(initials, 'Escape')).toEqual({ to: 'menu', key: 'save' })
  })
})
