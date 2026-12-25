import { describe, expect, it } from 'vite-plus/test'
import {
  GAME_OVER_QUIET_MS,
  nextScreen,
  type ScreenEvent,
  type ScreenState,
  screenAt,
  stepBack,
} from '../../src/components/hexagonoids/menu/screenState'

const after = (state: ScreenState, ...events: ScreenEvent[]) =>
  events.reduce(nextScreen, state)

const end = (madeTheList: boolean): ScreenEvent => ({
  type: 'end',
  score: 1200,
  madeTheList,
  at: 5000,
})

/** Press Escape once. */
const escape = (state: ScreenState) => {
  const step = stepBack(state)
  return step === null ? state : nextScreen(state, step)
}

describe('a game', () => {
  it('starts from the title, pauses and carries on', () => {
    const playing = after(screenAt('title'), { type: 'start' })
    expect(playing.phase).toBe('playing')
    const paused = after(playing, { type: 'pause' })
    expect(paused.phase).toBe('paused')
    expect(after(paused, { type: 'resume' }).phase).toBe('playing')
  })

  it('ends on the game-over screen', () => {
    const over = after(screenAt('playing'), end(false))
    expect(over).toMatchObject({ phase: 'game-over', sub: null, score: 1200 })
    expect(over.quietUntil).toBe(5000 + GAME_OVER_QUIET_MS)
    expect(after(over, { type: 'start' })).toEqual(screenAt('playing'))
    expect(after(over, { type: 'quit' })).toEqual(screenAt('title'))
  })

  it('can be ended from the pause menu, but not thrown away', () => {
    const paused = screenAt('paused')
    expect(nextScreen(paused, { type: 'start' })).toBe(paused)
    const over = after(paused, end(true))
    // The player is not flying, so the menu listens at once.
    expect(over).toMatchObject({ sub: 'initials', quietUntil: 0 })
    expect(after(paused, end(false))).toMatchObject({ phase: 'game-over' })
  })

  it('asks for initials first when the score made the list', () => {
    const over = after(screenAt('playing'), end(true))
    expect(over.sub).toBe('initials')
    // Nothing skips the initials.
    expect(after(over, { type: 'start' }, { type: 'quit' })).toBe(over)

    const list = after(over, { type: 'initials-saved', row: 3 })
    expect(list).toMatchObject({ phase: 'game-over', sub: null, newRow: 3 })
    expect(after(list, { type: 'start' })).toEqual(screenAt('playing'))
    expect(after(list, { type: 'quit' })).toEqual(screenAt('title'))
  })

  it('shows game over when another tab filled the list meanwhile', () => {
    const over = after(screenAt('playing'), end(true))
    const done = after(over, { type: 'initials-saved', row: null })
    expect(done).toMatchObject({ phase: 'game-over', sub: null, newRow: null })
  })

  it.each(['title', 'tool'] as const)('does not end from %s', (phase) => {
    const state = screenAt(phase)
    expect(nextScreen(state, end(true))).toBe(state)
  })
})

describe('screens over the main menu', () => {
  it.each(['title', 'paused'] as const)(
    'open and close from %s, and remember which one it was',
    (phase) => {
      const open = after(screenAt(phase), { type: 'open', sub: 'settings' })
      expect(open.sub).toBe('settings')
      const closed = after(open, { type: 'back' })
      expect(closed).toMatchObject({ phase, sub: null, from: 'settings' })
    }
  )

  it('must be closed before the game can start or carry on', () => {
    const open = after(screenAt('paused'), { type: 'open', sub: 'settings' })
    expect(after(open, { type: 'start' }, { type: 'resume' })).toBe(open)
  })

  it('do not open during a game', () => {
    const playing = screenAt('playing')
    const event: ScreenEvent = { type: 'open', sub: 'high-scores' }
    expect(nextScreen(playing, event)).toBe(playing)
  })
})

describe('Escape', () => {
  it('pauses, and then carries on', () => {
    const paused = escape(screenAt('playing'))
    expect(paused.phase).toBe('paused')
    expect(escape(paused).phase).toBe('playing')
  })

  it('goes back one step at a time', () => {
    const list = after(screenAt('paused'), { type: 'open', sub: 'high-scores' })
    const menu = escape(list)
    expect(menu).toMatchObject({ phase: 'paused', sub: null })
  })

  it('goes from game over to the title, and stays there', () => {
    const title = escape(after(screenAt('playing'), end(false)))
    expect(title.phase).toBe('title')
    expect(stepBack(title)).toBeNull()
  })

  it('leaves a developer tool for the title', () => {
    expect(escape(screenAt('tool')).phase).toBe('title')
  })
})
