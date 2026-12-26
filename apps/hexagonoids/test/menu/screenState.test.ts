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

/** The player has lost the last ship. */
const end = (row: number | null = null) => ({
  type: 'end' as const,
  isOver: true,
  score: 1200,
  row,
  at: 5000,
  unlockAt: 7500,
})
/** The player has ended the game in a pause. */
const leave = (row: number | null = null): ScreenEvent => ({
  ...end(row),
  isOver: false,
})
const save = (next: 'again' | 'back', row: number | null = 3): ScreenEvent => ({
  type: 'initials-saved',
  row,
  next,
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

  it('ends with a result, from which the next one starts', () => {
    const over = after(screenAt('playing'), end())
    expect(over).toEqual({
      ...screenAt('over'),
      lastGame: { score: 1200, row: null },
      quietUntil: 5000 + QUIET_MS,
      lockedUntil: 7500,
    })
    expect(after(over, start)).toEqual(screenAt('playing'))
    // Nothing else opens from there.
    expect(after(over, startArena, openArena, { type: 'pause' })).toBe(over)
  })

  it('leaves its score on the main menu until the next one', () => {
    const title = escape(after(screenAt('playing'), end()))
    expect(title).toMatchObject({ phase: 'title', sub: null })
    expect(title.lastGame).toEqual({ score: 1200, row: null })
    const settings = after(title, { type: 'open', sub: 'settings' })
    expect(escape(settings).lastGame).toEqual(title.lastGame)
    expect(after(title, start)).toEqual(screenAt('playing'))
  })

  it('asks for initials first when the score made the list', () => {
    const over = after(screenAt('playing'), end(3))
    expect(over).toMatchObject({ phase: 'over', sub: 'initials' })
    expect(over.lastGame).toEqual({ score: 1200, row: 3 })
    // Nothing skips the initials.
    expect(after(over, start, { type: 'back' })).toBe(over)
    expect(escape(over)).toBe(over)

    // Another tab has saved a better one since.
    expect(after(over, save('back', 4))).toMatchObject({
      phase: 'title',
      sub: null,
      lastGame: { score: 1200, row: 4 },
    })
    expect(after(over, save('again'))).toEqual(screenAt('playing'))
  })

  it('can be ended from the pause, but not thrown away', () => {
    const paused = screenAt('paused')
    expect(nextScreen(paused, start)).toBe(paused)
    // The player is not flying, so the menu listens at once.
    expect(after(paused, leave(0))).toMatchObject({
      phase: 'title',
      sub: 'initials',
      quietUntil: 0,
      lockedUntil: 0,
    })
    expect(after(paused, leave())).toMatchObject({ phase: 'title', sub: null })
  })

  it('leaves no line on the menu when nothing was scored', () => {
    const event: ScreenEvent = {
      type: 'end',
      isOver: false,
      score: 0,
      row: null,
      at: 0,
      unlockAt: 0,
    }
    expect(nextScreen(screenAt('paused'), event)).toEqual(screenAt('title'))
  })

  it.each(['title', 'tool'] as const)('does not end from %s', (phase) => {
    const state = screenAt(phase)
    expect(nextScreen(state, end(0))).toBe(state)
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

  it('ends with a result, from which the next one starts', () => {
    const over = after(screenAt('playing', 'arena'), end())
    expect(over).toEqual({
      ...screenAt('over', 'arena'),
      lastGame: { score: 1200, row: null },
      quietUntil: 5000 + QUIET_MS,
      lockedUntil: 7500,
    })
    expect(after(over, startArena)).toEqual(screenAt('playing', 'arena'))
    // Nothing else opens from there.
    expect(after(over, start, openArena, { type: 'pause' })).toBe(over)

    const arena = escape(over)
    expect(arena).toMatchObject({
      phase: 'title',
      sub: 'arena',
      lastGame: over.lastGame,
    })
    expect(escape(arena)).toMatchObject({ sub: null, from: 'arena' })
  })

  it('takes the initials next to its result', () => {
    const over = after(screenAt('playing', 'arena'), end(3))
    expect(over).toMatchObject({ phase: 'over', sub: 'initials' })
    expect(after(over, startArena)).toBe(over)
    expect(escape(over)).toBe(over)
    expect(after(over, save('back'))).toMatchObject({
      phase: 'title',
      sub: 'arena',
      lastGame: { score: 1200, row: 3 },
    })
    expect(after(over, save('again'))).toEqual(screenAt('playing', 'arena'))
  })

  it('ends without a result when the player has ended it in a pause', () => {
    const paused = screenAt('paused', 'arena')
    const arena = after(paused, leave())
    expect(arena).toMatchObject({ phase: 'title', sub: 'arena' })
    const initials = after(paused, leave(3))
    expect(initials).toMatchObject({ phase: 'title', sub: 'initials' })
    expect(after(initials, save('back')).sub).toBe('arena')
    expect(after(initials, save('again')).phase).toBe('playing')
  })

  it('still has its result after a pause behind the last round', () => {
    const over = after(screenAt('paused', 'arena'), end())
    expect(over).toMatchObject({ phase: 'over', sub: null, lockedUntil: 0 })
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
    for (const row of [0, null]) {
      expect(after(paused, end(row))).toEqual({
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

it('is never more than two steps from the main menu', () => {
  const events: ScreenEvent[] = [
    start,
    startArena,
    startOverseer,
    { type: 'pause' },
    openArena,
    openOverseer,
    { type: 'open', sub: 'high-scores' },
    { type: 'open', sub: 'settings' },
    end(0),
    end(),
    leave(0),
    leave(),
    save('back'),
    { type: 'back' },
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
    'over initials',
    'over null',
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
    if (state.sub === null && state.phase !== 'over') continue
    // The initials have no way back. Saving them leads on.
    const saved = after(state, save('back'))
    const isThere = saved.sub === null && saved.phase !== 'over'
    const back = isThere ? saved : escape(saved)
    const phase = state.phase === 'over' ? 'title' : state.phase
    expect(back.phase).toBe(phase)
    expect(escape(back).sub).toBeNull()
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
  expect(pilots(start, end(0))).toBeNull()

  expect(inArena(openArena)).toBe(true)
  expect(inArena(openArena, startArena)).toBe(true)
  expect(inArena(openArena, startArena, pause, scores)).toBe(true)
  expect(inArena(openArena, startArena, pause, end(0))).toBe(true)
  expect(inArena(openArena, startArena, end())).toBe(true)

  const back: ScreenEvent = { type: 'back' }
  expect(inArena(openArena, back)).toBe(false)
  expect(inArena(openArena, startArena, end(), back)).toBe(true)
  expect(inArena(openArena, startArena, end(), back, back)).toBe(false)
  expect(inArena(openArena, startArena, end(), back, back, scores)).toBe(false)

  expect(pilots(openOverseer)).toBe('overseer')
  expect(pilots(openOverseer, startOverseer, pause)).toBe('overseer')
  expect(pilots(openOverseer, startOverseer, pause, end())).toBeNull()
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
