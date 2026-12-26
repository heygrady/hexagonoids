import { describe, expect, it } from 'vite-plus/test'
import {
  gameWithPilots,
  nextScreen,
  QUIET_MS,
  type ScreenEvent,
  type ScreenState,
  screenAt,
  stepBack,
} from '../../src/components/hexagonoids/menu/screenState'

const after = (state: ScreenState, ...events: ScreenEvent[]) =>
  events.reduce(nextScreen, state)

const start: ScreenEvent = { type: 'start', game: 'play' }
const startArena: ScreenEvent = { type: 'start', game: 'arena' }
const openArena: ScreenEvent = { type: 'open', sub: 'arena' }
const startOverseer: ScreenEvent = { type: 'start', game: 'overseer' }
const openOverseer: ScreenEvent = { type: 'open', sub: 'overseer' }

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
    const playing = after(screenAt('title'), start)
    expect(playing.phase).toBe('playing')
    const paused = after(playing, { type: 'pause' })
    expect(paused.phase).toBe('paused')
    expect(after(paused, { type: 'resume' }).phase).toBe('playing')
  })

  it('ends at the main menu, with its score, until the next one', () => {
    const over = after(screenAt('playing'), end(false))
    expect(over).toEqual({
      ...screenAt('title'),
      lastGame: { score: 1200, row: null },
      quietUntil: 5000 + QUIET_MS,
    })
    const settings = after(over, { type: 'open', sub: 'settings' })
    expect(escape(settings).lastGame).toEqual(over.lastGame)
    expect(after(over, start)).toEqual(screenAt('playing'))
  })

  it('asks for initials first when the score made the list', () => {
    const over = after(screenAt('playing'), end(true))
    expect(over.sub).toBe('initials')
    // Nothing skips the initials.
    expect(after(over, start, { type: 'back' })).toBe(over)
    expect(escape(over)).toBe(over)

    const saved = after(over, { type: 'initials-saved', row: 3 })
    expect(saved).toMatchObject({
      phase: 'title',
      sub: null,
      lastGame: { score: 1200, row: 3 },
    })
  })

  it('can be ended from the pause, but not thrown away', () => {
    const paused = screenAt('paused')
    expect(nextScreen(paused, start)).toBe(paused)
    // The player is not flying, so the menu listens at once.
    expect(after(paused, end(true))).toMatchObject({
      phase: 'title',
      sub: 'initials',
      quietUntil: 0,
    })
  })

  it('leaves no line on the menu when nothing was scored', () => {
    const event: ScreenEvent = {
      type: 'end',
      score: 0,
      madeTheList: false,
      at: 0,
    }
    expect(nextScreen(screenAt('paused'), event)).toEqual(screenAt('title'))
  })

  it.each(['title', 'tool'] as const)('does not end from %s', (phase) => {
    const state = screenAt(phase)
    expect(nextScreen(state, end(true))).toBe(state)
  })
})

describe('a game in the arena', () => {
  it('starts from its own screen only', () => {
    const title = screenAt('title')
    expect(nextScreen(title, startArena)).toBe(title)
    const arena = after(title, openArena)
    expect(arena).toMatchObject({ phase: 'title', sub: 'arena' })
    expect(nextScreen(arena, start)).toBe(arena)
    expect(after(arena, startArena)).toEqual(screenAt('playing', 'arena'))
  })

  it('stays the same game through a pause', () => {
    const paused = after(screenAt('playing', 'arena'), { type: 'pause' })
    expect(paused).toEqual(screenAt('paused', 'arena'))
    expect(nextScreen(paused, openArena)).toBe(paused)
    expect(escape(paused)).toEqual(screenAt('playing', 'arena'))
  })

  it.each(['playing', 'paused'] as const)(
    'ends from %s on its own screen, one step from the main menu',
    (phase) => {
      const over = after(screenAt(phase, 'arena'), end(false))
      expect(over).toMatchObject({
        phase: 'title',
        sub: 'arena',
        lastGame: { score: 1200, row: null },
      })
      expect(after(over, startArena).phase).toBe('playing')
      expect(escape(over)).toMatchObject({ sub: null, from: 'arena' })
    }
  )

  it('goes there after the initials too', () => {
    const over = after(screenAt('playing', 'arena'), end(true))
    expect(over.sub).toBe('initials')
    expect(after(over, { type: 'initials-saved', row: 0 }).sub).toBe('arena')
  })
})

describe("the overseer's world", () => {
  it('starts from its own screen only', () => {
    const title = screenAt('title')
    expect(nextScreen(title, startOverseer)).toBe(title)
    const overseer = after(title, openOverseer)
    expect(nextScreen(overseer, startArena)).toBe(overseer)
    expect(after(overseer, startOverseer)).toEqual(
      screenAt('playing', 'overseer')
    )
  })

  it('leads back to its row of the main menu, without a result', () => {
    const paused = screenAt('paused', 'overseer')
    expect(nextScreen(paused, openOverseer)).toBe(paused)
    for (const madeTheList of [true, false]) {
      expect(after(paused, end(madeTheList))).toEqual({
        ...screenAt('title', 'overseer'),
        from: 'overseer',
      })
    }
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
    expect(after(open, start, { type: 'resume' })).toBe(open)
  })

  it('do not open during a game', () => {
    const playing = screenAt('playing')
    const event: ScreenEvent = { type: 'open', sub: 'high-scores' }
    expect(nextScreen(playing, event)).toBe(playing)
  })
})

it('is never more than one step from the main menu', () => {
  const events: ScreenEvent[] = [
    start,
    startArena,
    startOverseer,
    { type: 'pause' },
    openArena,
    openOverseer,
    { type: 'open', sub: 'high-scores' },
    { type: 'open', sub: 'settings' },
    end(true),
    end(false),
  ]
  // Every screen that a player can reach in five steps.
  let reached = [screenAt('title')]
  for (let step = 0; step < 5; step++) {
    reached = reached.flatMap((s) => [
      s,
      ...events.map((e) => nextScreen(s, e)),
    ])
  }
  const open = new Map(reached.map((s) => [`${s.phase} ${s.sub}`, s]))
  expect([...open.keys()].toSorted()).toEqual([
    'paused high-scores',
    'paused null',
    'paused settings',
    'playing null',
    'title arena',
    'title high-scores',
    'title initials',
    'title null',
    'title overseer',
    'title settings',
  ])
  for (const state of open.values()) {
    if (state.sub === null) continue
    // The initials have no way back. Saving them leads on.
    const saved = after(state, { type: 'initials-saved', row: 0 })
    const back = saved.sub === null ? saved : escape(saved)
    expect(back).toMatchObject({ phase: state.phase, sub: null })
  }
})

it('knows when other pilots fly', () => {
  const pilots = (...events: ScreenEvent[]) =>
    gameWithPilots(after(screenAt('title'), ...events))
  const inArena = (...events: ScreenEvent[]) => pilots(...events) === 'arena'
  const pause: ScreenEvent = { type: 'pause' }
  const scores: ScreenEvent = { type: 'open', sub: 'high-scores' }

  expect(pilots()).toBeNull()
  expect(pilots(start)).toBeNull()
  expect(pilots(start, end(true))).toBeNull()

  expect(inArena(openArena)).toBe(true)
  expect(inArena(openArena, startArena)).toBe(true)
  expect(inArena(openArena, startArena, pause, scores)).toBe(true)
  expect(inArena(openArena, startArena, end(true))).toBe(true)
  expect(inArena(openArena, startArena, end(false))).toBe(true)

  const back: ScreenEvent = { type: 'back' }
  expect(inArena(openArena, back)).toBe(false)
  expect(inArena(openArena, startArena, end(false), back)).toBe(false)
  expect(inArena(openArena, startArena, end(false), back, scores)).toBe(false)

  expect(pilots(openOverseer)).toBe('overseer')
  expect(pilots(openOverseer, startOverseer, pause)).toBe('overseer')
  expect(pilots(openOverseer, startOverseer, pause, end(false))).toBeNull()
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

  it('has nowhere to go from the main menu', () => {
    expect(stepBack(screenAt('title'))).toBeNull()
  })

  it('leaves a developer tool for the title', () => {
    expect(escape(screenAt('tool')).phase).toBe('title')
  })
})
