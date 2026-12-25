import { spawnRock } from '@heygrady/hexagonoids-engine'
import type { ReactiveEngine } from '@heygrady/hexagonoids-engine/solid'
import { fireEvent, screen } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as ReactiveEngine | undefined,
  hold: vi.fn(),
  release: vi.fn(),
}))

vi.mock('@babylonjs/core/Engines/engine', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine')
  class Engine extends NullEngine {
    constructor(private readonly canvas: HTMLCanvasElement) {
      super()
    }
    override getRenderingCanvas() {
      return this.canvas
    }
  }
  return { Engine }
})
vi.mock('@heygrady/hexagonoids-engine/solid', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@heygrady/hexagonoids-engine/solid')>()
  const createReactiveEngine: typeof original.createReactiveEngine = (
    ...args
  ) => {
    mocks.engine = original.createReactiveEngine(...args)
    return mocks.engine
  }
  return { ...original, createReactiveEngine }
})
vi.mock('@heygrady/solid-tone-core', () => ({
  play: vi.fn(),
  hold: mocks.hold,
  release: mocks.release,
  LazyAudio: () => null,
}))
// Training needs real workers.
vi.mock('../../src/components/hexagonoids/modes/ObserveController', () => ({
  ObserveController: () => null,
}))

import { HIGH_SCORES_KEY } from '../../src/components/hexagonoids/menu/highScores'
import type { AppMode } from '../../src/components/hexagonoids/types'
import { cleanUpGame, renderGame } from '../helpers/renderGame'
import { blockStorage, stubStorage } from '../helpers/storage'

// The first test loads all of Babylon.
vi.setConfig({ testTimeout: 30_000 })

const start = (mode?: AppMode) => renderGame(() => mocks.engine, mode)
type Game = Awaited<ReturnType<typeof start>>

/** Press and hold a key, in the element that has the focus. */
const down = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init })
const up = (key: string) =>
  fireEvent.keyUp(document.activeElement ?? document.body, { key })
const press = (...keys: string[]) => {
  for (const key of keys) {
    down(key)
    up(key)
  }
}

const row = (name: string) => screen.getByRole('button', { name })
const title = () => screen.queryByRole('heading')?.textContent ?? null
const menuIsOpen = () => title() !== null

/** Wait until menus listen to keys again after a game. */
const waitAMoment = () => {
  const later = performance.now() + 1001
  vi.spyOn(performance, 'now').mockReturnValue(later)
}

/** Shoot a rock at a safe distance, which leaves sparks and no more rocks. */
const breakRock = ({ engine, player, frames }: Game) => {
  down(' ')
  frames()
  up(' ')
  frames(40)
  engine.mutate((draft) => {
    for (const bullet of draft.bullets.values()) {
      spawnRock(draft, bullet, 2, engine.rng)
    }
  })
  frames()
  engine.mutate((draft) => draft.rocks.clear())
  expect(player().score).toBeGreaterThan(0)
}

const sparks = ({ scene }: Game) =>
  scene.transformNodes
    .filter(({ name }) => name.startsWith('sparkOrigin'))
    .map(({ rotationQuaternion }) => String(rotationQuaternion))

beforeEach(() => {
  stubStorage()
  window.history.replaceState({}, '', '/')
})

afterEach(() => {
  cleanUpGame()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('main menu', () => {
  it('starts a game with Space, without a shot', async () => {
    const { state, frames } = await start()
    expect(row('Play')).toHaveFocus()

    down(' ')
    expect(menuIsOpen()).toBe(false)
    frames(3)
    down(' ', { repeat: true })
    frames(3)
    expect(state.players.size).toBe(1)
    expect(state.bullets.size).toBe(0)

    up(' ')
    down(' ')
    frames()
    expect(state.bullets.size).toBe(1)
  })

  it('starts a game with a click', async () => {
    const { state } = await start()
    fireEvent.click(row('Play'))
    expect(menuIsOpen()).toBe(false)
    expect(state.players.size).toBe(1)
  })

  it('opens a screen and comes back to the same row', async () => {
    await start()
    press('ArrowDown', 'Enter')
    expect(title()).toBe('High scores')
    expect(row('Back')).toHaveFocus()

    press('Escape')
    expect(row('High scores')).toHaveFocus()
    press('ArrowDown')
    expect(row('Settings')).toHaveFocus()
    // Escape has nowhere to go from here.
    press('Escape')
    expect(title()).toBe('Hexagonoids')
  })

  it('leaves the keys of a link on the page alone', async () => {
    const { state } = await start()
    const link = document.createElement('a')
    link.href = '#more'
    document.body.append(link)
    link.focus()

    // False would mean that the menu took the key.
    expect(fireEvent.keyDown(link, { key: 'Enter' })).toBe(true)
    expect(state.players.size).toBe(0)
    link.remove()

    // With nothing focused, the last row still answers.
    press(' ')
    expect(state.players.size).toBe(1)
  })

  it('leaves every key to the page while it is out of view', async () => {
    const { state, scrollOutOfView, scrollIntoView } = await start()
    press('ArrowDown')
    scrollOutOfView()
    expect(document.body).toHaveFocus()
    expect(down(' ')).toBe(true)
    expect(state.players.size).toBe(0)

    scrollIntoView()
    expect(row('High scores')).toHaveFocus()
  })
})

describe('pause', () => {
  it('stops the clock until the game goes on', async () => {
    const { state, frames } = await start()
    press(' ')
    frames(10)
    press('Escape')
    expect(row('Resume')).toHaveFocus()

    const { now } = state
    frames(100)
    expect(state.now).toBe(now)

    press('Escape')
    expect(menuIsOpen()).toBe(false)
    frames(10)
    expect(state.now).toBe(now + 160)
  })

  it('holds effects and the camera in place', async () => {
    const game = await start()
    press(' ')
    breakRock(game)
    game.frames(3)
    const camera = game.scene.getTransformNodeByName('shipCameraOrigin')
    press('Escape')

    const before = [sparks(game), String(camera?.rotationQuaternion)]
    expect(before[0]).toHaveLength(6)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
    game.frames(100)
    expect([sparks(game), String(camera?.rotationQuaternion)]).toEqual(before)

    press('Escape')
    game.frames(3)
    expect(sparks(game)).not.toEqual(before[0])
    game.frames(100)
    expect(sparks(game)).toEqual([])
  })

  it('lets go of the thruster, its sound and every key', async () => {
    const { player, frames } = await start()
    press(' ')
    down('ArrowUp')
    frames(2)
    expect(mocks.hold).toHaveBeenLastCalledWith('thruster')

    press('Escape')
    mocks.hold.mockClear()
    frames(2)
    expect(mocks.release).toHaveBeenLastCalledWith('thruster')

    // The key is still down.
    press('Escape')
    down('ArrowUp', { repeat: true })
    frames(2)
    expect(player().thrustPressedAt).toBeNull()
    expect(mocks.hold).not.toHaveBeenCalled()
  })

  it('has these rows', async () => {
    await start()
    press(' ', 'Escape')
    const rows = screen.getAllByRole('button').map((r) => r.textContent)
    expect(rows.slice(0, 4)).toEqual([
      'Resume',
      'End game',
      'High scores',
      'Settings',
    ])
  })
})

describe('leaving the window', () => {
  const hideTab = () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
  }
  const showTab = () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))
  }

  it.each([
    [
      'another window',
      () => fireEvent.blur(window),
      () => fireEvent.focus(window),
    ],
    ['another tab', hideTab, showTab],
  ])('for %s pauses, and stays paused', async (_, leave, comeBack) => {
    const { state, player, frames } = await start()
    press(' ')
    down('ArrowUp')
    frames(2)
    mocks.release.mockClear()

    // A hidden tab draws no frames, so the sound must stop before the next one.
    leave()
    expect(mocks.release).toHaveBeenCalledWith('thruster')
    expect(row('Resume')).toHaveFocus()

    const { now } = state
    comeBack()
    frames(10)
    expect(row('Resume')).toHaveFocus()
    expect(state.now).toBe(now)

    press('Escape')
    frames(2)
    expect(menuIsOpen()).toBe(false)
    expect(player().thrustPressedAt).toBeNull()
  })

  it('changes nothing on the title screen or after a game', async () => {
    const { endGame } = await start()
    fireEvent.blur(window)
    expect(title()).toBe('Hexagonoids')
    press(' ')
    endGame(0)
    fireEvent.blur(window)
    expect(title()).toBe('Game over')
  })

  it('does not pause a developer tool, but lets go of the keys', async () => {
    const { state, player, frames } = await start('spawn-debug')
    down('ArrowUp')
    frames(2)
    expect(player().thrustPressedAt).not.toBeNull()

    const { now } = state
    fireEvent.blur(window)
    hideTab()
    frames(2)
    expect(menuIsOpen()).toBe(false)
    expect(player().thrustPressedAt).toBeNull()
    expect(state.now).toBeGreaterThan(now)
  })

  it('leaves the keys to the page if the game is out of view', async () => {
    const { scrollOutOfView, scrollIntoView } = await start()
    press(' ')
    scrollOutOfView()
    fireEvent.blur(window)
    expect(title()).toBe('Hexagonoids')
    expect(document.body).toHaveFocus()

    scrollIntoView()
    expect(row('Resume')).toHaveFocus()
  })
})

describe('End game', () => {
  it('takes a good score to the initials, and then to the list', async () => {
    const game = await start()
    press(' ')
    breakRock(game)
    const { score } = game.player()
    press('Escape')
    fireEvent.click(row('End game'))

    // The engine is in the same state as after a last crash.
    expect(game.state.endedAt).toBe(game.state.now)
    expect(game.state.ships.size).toBe(0)
    expect(title()).toBe('New high score')

    // Keys work at once, because nobody was flying.
    press('m', 'a', 'x', 'Enter')
    expect(title()).toBe('High scores')
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(`MAX${score}`)
  })

  it('goes to game over when the score is not good enough', async () => {
    const { state } = await start()
    press(' ', 'Escape', 'ArrowDown', 'Enter')
    expect(title()).toBe('Game over')
    expect(row('Play again')).toHaveFocus()
    expect(localStorage.getItem(HIGH_SCORES_KEY)).toBeNull()

    press('Enter')
    expect(menuIsOpen()).toBe(false)
    expect(state.endedAt).toBeNull()
    expect(state.ships.size).toBe(1)
  })
})

describe('game over', () => {
  it('takes the initials and marks the new row', async () => {
    const { state, frames, endGame } = await start()
    press(' ')
    endGame(4200)
    expect(title()).toBe('New high score')
    expect(screen.getByText('Score 4200')).toBeInTheDocument()

    // A player who is still flying with W does not type a W.
    press('w', ' ', 'Enter')
    waitAMoment()
    expect(screen.getByRole('spinbutton', { name: 'Initial 1' })).toHaveFocus()
    press('z', 'a', 'ArrowUp', 'ArrowUp', 'ArrowRight')
    expect(row('Save')).toHaveFocus()
    press('Enter')

    expect(title()).toBe('High scores')
    const marked = screen
      .getAllByRole('row')
      .filter((line) => line.getAttribute('aria-current') === 'true')
    expect(marked).toHaveLength(1)
    expect(marked[0]?.textContent).toContain('ZAC4200')

    expect(row('Play again')).toHaveFocus()
    press('ArrowDown', 'Enter')
    expect(title()).toBe('Hexagonoids')

    // The rocks drift on behind the title.
    expect(state.players.size).toBe(0)
    const { now } = state
    frames(5)
    expect(state.now).toBeGreaterThan(now)
  })

  it('offers the last initials, which one press saves', async () => {
    const { endGame } = await start()
    press(' ')
    endGame(100)
    waitAMoment()
    press('m', 'a', 'x', 'Enter', ' ')
    expect(menuIsOpen()).toBe(false)
    endGame(200)
    waitAMoment()
    press(' ')

    const lines = screen.getAllByRole('row').map((line) => line.textContent)
    expect(lines[1]).toContain('MAX200')
    expect(lines[2]).toContain('MAX100')
  })

  it('keeps the score when the player presses Escape', async () => {
    const { endGame } = await start()
    press(' ')
    endGame(300)
    waitAMoment()
    press('Escape')
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('AAA')
  })

  it('does not restart from a key that was held', async () => {
    const { state, endGame } = await start()
    press(' ')
    endGame(0)
    expect(title()).toBe('Game over')
    press(' ')
    down('Enter', { repeat: true })
    expect(state.endedAt).not.toBeNull()

    waitAMoment()
    down(' ', { repeat: true })
    expect(state.endedAt).not.toBeNull()
    up(' ')
    press(' ')
    expect(state.endedAt).toBeNull()
  })

  it('works when storage is blocked', async () => {
    blockStorage()
    const { endGame } = await start()
    press(' ')
    endGame(100)
    waitAMoment()
    press('Enter', 'Enter', 'Enter', 'Enter')
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('AAA')
  })
})

it('turns sound off in the settings, and remembers it', async () => {
  await start()
  press('ArrowDown', 'ArrowDown', 'Enter')
  expect(screen.getByRole('switch', { name: 'Sound' })).toBeChecked()
  press(' ')
  expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked()

  cleanUpGame()
  await start()
  fireEvent.click(row('Settings'))
  expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked()
})

describe('developer tools', () => {
  it('open from the menu, and Escape leads back to it', async () => {
    const { state } = await start()
    fireEvent.click(row('Observe'))
    expect(window.location.pathname).toBe('/mode/observe')
    expect(menuIsOpen()).toBe(false)

    press('Escape')
    expect(window.location.pathname).toBe('/')
    expect(row('Play')).toHaveFocus()
    expect(state.players.size).toBe(0)
  })

  it('do not count towards the high scores', async () => {
    const { state, endGame } = await start('spawn-debug')
    expect(menuIsOpen()).toBe(false)
    endGame(9000)
    expect(state.endedAt).not.toBeNull()
    expect(menuIsOpen()).toBe(false)

    press('Escape')
    expect(row('Play')).toHaveFocus()
    expect(state.players.size).toBe(0)
    expect(localStorage.getItem(HIGH_SCORES_KEY)).toBeNull()
  })

  it('are not listed in a production build, and have no keys', async () => {
    vi.stubEnv('DEV', false)
    await start()
    expect(screen.queryByText('Observe')).toBeNull()
    down('O', { shiftKey: true })
    down('S', { shiftKey: true })
    expect(window.location.pathname).toBe('/')
  })
})
