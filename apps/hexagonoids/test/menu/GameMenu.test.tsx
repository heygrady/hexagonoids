import { Quaternion, Vector3, worldOf } from '@heygrady/hexagonoids-engine'
import type { LazyAudioProps } from '@heygrady/solid-tone'
import { fireEvent, screen, within } from '@testing-library/dom'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vite-plus/test'

import type { WasmEngineInstance } from '../../src/components/hexagonoids/engine/wasmEngine'

const mocks = vi.hoisted(() => ({
  engine: undefined as WasmEngineInstance | undefined,
  /** Stands for the workers in which the pilots of the arena learn. */
  startPopulations: vi.fn(),
  reportGeneration: (_name: string, _generation: unknown) => {},
  closePopulations: vi.fn(async () => {}),
  /** The populations that evolve now. */
  evolving: new Map<string, () => void>(),
  /** What the arena saved before. */
  newest: vi.fn(async (_goal: string): Promise<unknown> => undefined),
  hold: vi.fn(),
  release: vi.fn(),
  /** Mount the real audio. Without Web Audio in jsdom, it fails. */
  mountAudio: false,
}))

vi.mock(
  '../../src/components/hexagonoids/engine/wasmEngine',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../src/components/hexagonoids/engine/wasmEngine')
      >()
    const createWasmEngine = (
      options?: Parameters<typeof original.createWasmEngine>[0]
    ) => {
      mocks.engine = original.createWasmEngine({ ...options, seed: 'menu' })
      return mocks.engine
    }
    return { ...original, createWasmEngine }
  }
)
vi.mock('@heygrady/solid-tone', async (importOriginal) => {
  const { LazyAudio } =
    await importOriginal<typeof import('@heygrady/solid-tone')>()
  return {
    play: vi.fn(),
    hold: mocks.hold,
    release: mocks.release,
    LazyAudio: (props: LazyAudioProps) =>
      mocks.mountAudio ? LazyAudio(props) : null,
  }
})
vi.mock('../../src/components/hexagonoids/training/startPopulations', () => ({
  startPopulations: (onGeneration: typeof mocks.reportGeneration) => {
    mocks.startPopulations()
    mocks.reportGeneration = onGeneration
    return {
      evolve: (name: string) =>
        new Promise<void>((resolve) => mocks.evolving.set(name, resolve)),
      stop: async (name: string) => {
        mocks.evolving.get(name)?.()
        mocks.evolving.delete(name)
      },
      close: mocks.closePopulations,
    }
  },
}))
// The pilots here have no networks, so the rules fly their ships.
vi.mock(
  '../../src/components/hexagonoids/training/trial',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    networkOf: () => undefined,
  })
)
vi.mock(
  '../../src/components/hexagonoids/training/savedPopulations',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    loadNewest: mocks.newest,
  })
)

import { TITLE_OPPONENTS } from '../../src/components/hexagonoids/engine/titleWorld'
import { LEAGUE_KEY } from '../../src/components/hexagonoids/league/league'
import { HIGH_SCORES_KEY } from '../../src/components/hexagonoids/menu/highScores'
import { SETTINGS_KEY } from '../../src/components/hexagonoids/menu/settings'
import { COLONY_IDS } from '../../src/components/hexagonoids/worlds/colonies'
import { act, cleanUpGame, renderGame } from '../helpers/renderGame'
import { blockStorage, stubStorage } from '../helpers/storage'

// The first test loads the whole game.
vi.setConfig({ testTimeout: 30_000 })

const start = () => renderGame(() => mocks.engine)
type Game = Awaited<ReturnType<typeof start>>

/** Lose the last ship of the last round, and wait for the result. */
const endGame = ({ lastCrash, frames }: Game, score: number) => {
  lastCrash(score)
  frames(255)
}

/** Lose all ships of a round in the arena at once. */
const loseRound = () => {
  const wasmEngine = mocks.engine
  if (wasmEngine === undefined) throw new Error('No engine')
  wasmEngine.setPlayerLives('player-1', 0)
  act(() => wasmEngine.killPlayer('player-1'))
}

/** Press and hold a key, in the element that has the focus. */
const down = (key: string, init: KeyboardEventInit = {}) =>
  act(() =>
    fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init })
  )
const up = (key: string) =>
  act(() => fireEvent.keyUp(document.activeElement ?? document.body, { key }))
const press = (...keys: string[]) => {
  for (const key of keys) {
    down(key)
    up(key)
  }
}

const row = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => act(() => fireEvent.click(row(name)))
const title = () =>
  screen.queryByRole('heading', { level: 2 })?.textContent ?? null
const menuIsOpen = () => title() !== null
const rows = () => screen.getAllByRole('button').map((r) => r.textContent)

/** Go from the title to the arena, and start a game there. */
const play = () => press('Enter', 'Enter')

const leaveWindow = () => act(() => fireEvent.blur(window))

/** Wait until menus listen to keys again after a game. */
const waitAMoment = () => {
  const later = performance.now() + 4001
  vi.spyOn(performance, 'now').mockReturnValue(later)
}

/** Shoot a rock at a safe distance, which leaves sparks and no more rocks. */
const breakRock = ({ player, frames }: Game) => {
  const wasmEngine = mocks.engine
  if (wasmEngine === undefined) throw new Error('No engine')
  down(' ')
  frames()
  up(' ')
  frames(40)
  for (const bullet of [...wasmEngine.state.bullets.values()]) {
    wasmEngine.spawnRockAt(bullet, 2)
  }
  frames()
  wasmEngine.clearRocks()
  expect(player().score).toBeGreaterThan(0)
}

/** Where the sparks are. They look like bullets, and no bullet is in the air when a test asks. */
const sparks = ({ lists: { bullets } }: Game) =>
  Array.from({ length: bullets.count }, (_, i) =>
    Array.from(bullets.matrices.subarray(i * 16, i * 16 + 16))
  )

beforeEach(() => {
  // A game without opponents is enough for most tests.
  stubStorage(new Map([[SETTINGS_KEY, '{"opponents":0}']]))
  window.history.replaceState({}, '', '/')
})

afterEach(() => {
  cleanUpGame()
  mocks.evolving.clear()
  mocks.newest.mockReset()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('main menu', () => {
  it.each([0, 8])('looks at the new ship, with %i others', async (others) => {
    stubStorage(new Map([[SETTINGS_KEY, `{"opponents":${others}}`]]))
    const { state, player, frames, lastCommit } = await start()
    play()
    frames()
    const ship = state.ships.get(player().shipId ?? '')
    const rotation = lastCommit()?.[0].camera.rotation
    if (ship === undefined || rotation === undefined) throw new Error('No ship')
    const { x, y, z, w } = rotation
    // The first picture still goes by the camera of the title, which moves it by one step.
    const middle = Vector3.Up().applyRotationQuaternion(
      new Quaternion(x, y, z, w)
    )
    expect(
      Vector3.Dot(middle, new Vector3(ship.x, ship.y, ship.z))
    ).toBeGreaterThan(Math.cos((1.5 / 180) * Math.PI))
  })

  it('starts a game with Space, without a shot', async () => {
    const { state, frames } = await start()
    expect(row('Arena')).toHaveFocus()
    press(' ')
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
    click('Arena')
    click('Play')
    expect(menuIsOpen()).toBe(false)
    expect(state.players.size).toBe(1)
  })

  it('opens a screen and comes back to the same row', async () => {
    await start()
    press('ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter')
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
    expect(title()).toBe('Hexagonoids')
    expect(state.players.has('player-1')).toBe(false)
    expect(state.players.size).toBe(TITLE_OPPONENTS)
    link.remove()

    // With nothing focused, the last row still answers.
    press(' ')
    expect(title()).toBe('Arena')
  })

  it('leaves every key to the page while it is out of view', async () => {
    const { state, scrollOutOfView, scrollIntoView } = await start()
    press('ArrowDown')
    scrollOutOfView()
    expect(document.body).toHaveFocus()
    expect(down(' ')).toBe(true)
    expect(title()).toBe('Hexagonoids')
    expect(state.players.has('player-1')).toBe(false)
    expect(state.players.size).toBe(TITLE_OPPONENTS)

    scrollIntoView()
    expect(row('Campaign')).toHaveFocus()
  })
})

describe('pause', () => {
  it('stops the clock until the game goes on', async () => {
    const { state, frames } = await start()
    play()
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
    play()
    breakRock(game)
    game.frames(3)
    press('Escape')

    const before = [sparks(game), game.lastCommit()]
    expect(before[0]).toHaveLength(6)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
    game.frames(100)
    expect([sparks(game), game.lastCommit()]).toEqual(before)

    press('Escape')
    game.frames(3)
    expect(sparks(game)).not.toEqual(before[0])
    game.frames(100)
    expect(sparks(game)).toEqual([])
  })

  it('lets go of the thruster, its sound and every key', async () => {
    const { player, frames } = await start()
    play()
    down('ArrowUp')
    frames(2)
    expect(mocks.hold).toHaveBeenLastCalledWith('thruster')

    press('Escape')
    mocks.hold.mockClear()
    frames(2)
    expect(mocks.release).toHaveBeenCalledWith('thruster')

    // The key is still down.
    press('Escape')
    down('ArrowUp', { repeat: true })
    frames(2)
    expect(player().thrustPressedAt).toBeNull()
    expect(mocks.hold).not.toHaveBeenCalled()
  })

  it('is the main menu, with Resume and End game in place of the games', async () => {
    await start()
    const main = ['Arena', 'Campaign', 'Watch', 'High scores', 'Settings']
    expect(rows().slice(0, 5)).toEqual(main)
    play()
    press('Escape')
    expect(title()).toBe('Hexagonoids')
    expect(rows()).toEqual(['Resume', 'End game', 'High scores', 'Settings'])
  })
})

describe('leaving the window', () => {
  const hideTab = () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => fireEvent(document, new Event('visibilitychange')))
  }
  const showTab = () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    act(() => fireEvent(document, new Event('visibilitychange')))
  }

  it.each([
    ['another window', leaveWindow, () => fireEvent.focus(window)],
    ['another tab', hideTab, showTab],
  ])('for %s pauses, and stays paused', async (_, leave, comeBack) => {
    const { state, player, frames } = await start()
    play()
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

  it('changes nothing on the title screen', async () => {
    await start()
    leaveWindow()
    expect(rows()[0]).toBe('Arena')
  })

  it('leaves the keys to the page if the game is out of view', async () => {
    const { scrollOutOfView, scrollIntoView } = await start()
    play()
    scrollOutOfView()
    leaveWindow()
    expect(title()).toBe('Hexagonoids')
    expect(document.body).toHaveFocus()

    scrollIntoView()
    expect(row('Resume')).toHaveFocus()
  })
})

describe('End game', () => {
  it('asks for the initials, and goes back to the arena', async () => {
    const game = await start()
    play()
    breakRock(game)
    const { score } = game.player()
    press('Escape')
    click('End game')
    expect(title()).toBe('Result')
    expect(screen.getByText(String(score))).toBeInTheDocument()
    expect(screen.getByText('New best')).toBeInTheDocument()

    // Keys work at once, because nobody was flying.
    press('m', 'a', 'x', 'ArrowDown')
    expect(row('Back')).toHaveFocus()
    press('Enter')
    expect(title()).toBe('Arena')
    expect(screen.getByText(`Score ${score}, new best`)).toBeInTheDocument()
    expect(row('Play')).toHaveFocus()
  })

  it('goes there without a word when nothing was scored', async () => {
    const { state } = await start()
    play()
    press('Escape', 'ArrowDown', 'Enter')
    expect(title()).toBe('Arena')
    expect(screen.queryByText(/^Score/)).toBeNull()
    expect(row('Play')).toHaveFocus()
    expect(state.players.has('player-1')).toBe(false)
    expect(state.players.size).toBe(TITLE_OPPONENTS)
    expect(localStorage.getItem(HIGH_SCORES_KEY)).toBeNull()
  })
})

describe('after the last crash', () => {
  it('opens the result when the keys work again', async () => {
    const { state, frames, lastCrash, lists } = await start()
    play()
    lastCrash(0)
    frames(245)
    expect(state.endedAt).not.toBeNull()
    expect(menuIsOpen()).toBe(false)
    // No board says before what the result says anyway.
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
    frames(10)
    expect(rows()).toEqual(['Play again', 'Back'])
    expect(row('Play again')).toHaveFocus()

    // The rocks drift on behind it, and the score at the edge goes away.
    const { now } = state
    expect(lists.words.count).toBeGreaterThan(0)
    frames(45)
    expect(state.now).toBeGreaterThan(now)
    expect(lists.words.count).toBe(0)
  })

  it('has rocks behind the result, however long it is open', async () => {
    const { state, frames, lastCrash } = await start()
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    play()
    lastCrash(0)
    wasmEngine.clearRocks()
    frames(300)
    expect(rows()).toEqual(['Play again', 'Back'])
    expect(state.rocks.size).toBeGreaterThan(5)
  })

  it.each([
    ['Escape', () => press('Escape')],
    ['leaving the window', () => leaveWindow()],
  ])('pauses with %s, also before the result', async (_, act) => {
    const { lastCrash } = await start()
    play()
    lastCrash(0)
    act()
    expect(rows().slice(0, 2)).toEqual(['Resume', 'End game'])
    click('End game')
    expect(rows()).toEqual(['Play again', 'Back'])
  })

  it('takes the initials, and shows the score and its place', async () => {
    const game = await start()
    play()
    endGame(game, 4200)
    expect(title()).toBe('Result')
    // In all, and in the last round.
    expect(screen.getAllByText('4200')).toHaveLength(2)
    expect(screen.getByText('New best')).toBeInTheDocument()

    // A player who is still flying with W does not type a W.
    press('w', ' ', 'Enter')
    waitAMoment()
    expect(screen.getByRole('spinbutton', { name: 'Initial 1' })).toHaveFocus()
    press('z', 'a', 'ArrowUp', 'ArrowUp', 'ArrowRight')
    expect(row('Play again')).toHaveFocus()
    click('Back')

    expect(title()).toBe('Arena')
    expect(screen.getByText('Score 4200, new best')).toBeInTheDocument()
    press('Escape')
    expect(screen.queryByText(/^Score/)).toBeNull()
    click('High scores')
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('ZAC')

    // The line is still there after a look at the list, but not in a new game.
    press('Escape')
    click('Arena')
    expect(screen.getByText('Score 4200, new best')).toBeInTheDocument()
    click('Play')
    press('Escape')
    click('End game')
    expect(title()).toBe('Arena')
    expect(screen.queryByText(/^Score/)).toBeNull()
  })

  it('takes one press to fly again, and still saves the score', async () => {
    const game = await start()
    play()
    // The first time nobody knows the initials. Without them one press is enough, too.
    for (const [i, score] of [300, 200, 100].entries()) {
      endGame(game, score)
      waitAMoment()
      expect(screen.getAllByRole('spinbutton')).toHaveLength(3)
      if (i === 1) press('m', 'a', 'x')
      press(' ')
      expect(menuIsOpen()).toBe(false)
      expect(game.state.players.size).toBe(1)
    }
    press('Escape')
    click('High scores')
    const saved = screen.getAllByRole('row').slice(1)
    expect(saved.map(({ textContent }) => textContent?.slice(0, 7))).toEqual([
      '1AAA300',
      '2MAX200',
      '3MAX100',
    ])
  })

  it('keeps the score when the player presses Escape', async () => {
    const game = await start()
    play()
    endGame(game, 300)
    waitAMoment()
    press('Escape', 'Escape')
    click('High scores')
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('AAA')
  })

  it('asks for no initials when the score is not on the list', async () => {
    const scores = Array.from({ length: 10 }, () => ({
      initials: 'ACE',
      score: 9000,
      date: '2026-12-01',
    }))
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify({ alone: scores }))
    const game = await start()
    play()
    endGame(game, 4200)
    expect(screen.getAllByText('4200')).toHaveLength(2)
    expect(screen.queryByText('New best')).toBeNull()
    // The game says what there is to beat.
    expect(screen.getByText('Your best 9000')).toBeInTheDocument()
    expect(screen.queryAllByRole('spinbutton')).toEqual([])
    waitAMoment()
    press('Escape')
    expect(title()).toBe('Arena')
    expect(row('Play')).toHaveFocus()
    expect(game.state.players.has('player-1')).toBe(false)
    expect(game.state.players.size).toBe(TITLE_OPPONENTS)
  })

  it('does not start a game from a key that was held', async () => {
    const game = await start()
    play()
    endGame(game, 0)
    press(' ')
    down('Enter', { repeat: true })
    expect(menuIsOpen()).toBe(true)

    waitAMoment()
    down(' ', { repeat: true })
    expect(menuIsOpen()).toBe(true)
    up(' ')
    press(' ')
    expect(menuIsOpen()).toBe(false)
  })

  it('works when storage is blocked', async () => {
    blockStorage()
    const game = await start()
    click('Arena')
    // Nothing is remembered, so this is the only way to be alone.
    for (let i = 0; i < 8; i++) click('Fewer Ships')
    click('Play')
    endGame(game, 100)
    waitAMoment()
    press('Escape', 'Escape')
    click('High scores')
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('AAA')
  })
})

it('turns sound and music off in the settings, and remembers it', async () => {
  await start()
  press('ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter')
  expect(screen.getByRole('switch', { name: 'Sound' })).toBeChecked()
  press(' ')
  expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked()
  expect(screen.getByRole('switch', { name: 'Music' })).toBeChecked()
  press('ArrowDown', 'ArrowDown', ' ')
  expect(screen.getByRole('switch', { name: 'Music' })).not.toBeChecked()

  cleanUpGame()
  await start()
  click('Settings')
  expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked()
  expect(screen.getByRole('switch', { name: 'Music' })).not.toBeChecked()
})

describe('arena', () => {
  // As the game is before the player changes anything.
  beforeEach(() => {
    stubStorage()
  })
  const opponents = () => screen.getByRole('spinbutton', { name: 'Ships' })
  const openArena = () => press('Enter')

  it('has a short screen, where one key starts the game', async () => {
    const { state, frames } = await start()
    openArena()
    expect(title()).toBe('Arena')
    expect(row('Play')).toHaveFocus()
    expect(opponents()).toHaveAttribute('aria-valuenow', '8')

    press(' ')
    expect(menuIsOpen()).toBe(false)
    expect(state.mode).toBe('arena')
    expect(state.players.size).toBe(9)
    // They all fly in within five seconds, and somebody flies them.
    const came = new Set<string>()
    const pilots = new Set<string>()
    for (let i = 0; i < 400; i++) {
      frames()
      for (const player of state.players.values()) {
        const { id, shipId, leftPressedAt, rightPressedAt } = player
        if (shipId !== null) came.add(id)
        if (leftPressedAt !== null || rightPressedAt !== null) pilots.add(id)
      }
    }
    expect(came.size).toBe(9)
    expect(pilots.size).toBeGreaterThan(0)
  })

  it('takes a number of opponents, and remembers it', async () => {
    await start()
    openArena()
    press('ArrowDown')
    expect(opponents()).toHaveFocus()
    press('ArrowLeft', 'a', 'ArrowRight')
    expect(opponents()).toHaveAttribute('aria-valuenow', '7')

    // Around the end, in both directions.
    press('Enter', 'd', ' ')
    expect(opponents()).toHaveAttribute('aria-valuenow', '10')
    press('Enter')
    expect(opponents()).toHaveAttribute('aria-valuenow', '0')
    press('ArrowLeft')
    expect(opponents()).toHaveAttribute('aria-valuenow', '10')
    click('Fewer Ships')
    expect(opponents()).toHaveAttribute('aria-valuenow', '9')
    expect(opponents()).toHaveFocus()

    cleanUpGame()
    await start()
    openArena()
    expect(opponents()).toHaveAttribute('aria-valuenow', '9')
    press('Enter')
    expect(mocks.engine?.state.players.size).toBe(10)
  })

  it('steps through the words for the rocks, and remembers one', async () => {
    const rocks = () => screen.getByRole('spinbutton', { name: 'Rocks' })
    await start()
    openArena()
    press('ArrowDown', 'ArrowDown')
    expect(rocks()).toHaveFocus()
    expect(rocks()).toHaveAttribute('aria-valuetext', 'Medium')
    for (const next of ['High', 'Max', 'Low', 'Medium', 'High']) {
      press('Enter')
      expect(rocks()).toHaveAttribute('aria-valuetext', next)
    }
    press('ArrowLeft', 'ArrowLeft')
    expect(rocks()).toHaveAttribute('aria-valuetext', 'Low')
    click('Next Rocks')
    click('Next Rocks')
    click('Previous Rocks')
    press('d')
    expect(rocks()).toHaveAttribute('aria-valuetext', 'High')

    cleanUpGame()
    await start()
    openArena()
    expect(rocks()).toHaveAttribute('aria-valuetext', 'High')
  })

  it.each([
    [0, 42],
    [1, 96],
    [2, 144],
    [3, 24],
  ])('begins with the rocks of the %ith word', async (steps, rocks) => {
    const { state } = await start()
    openArena()
    press('ArrowDown', 'ArrowDown')
    for (let i = 0; i < steps; i++) press('Enter')
    click('Play')
    expect(state.globeRocks).toBe(rocks)
  })

  it('leaves left and right alone on a row without a number', async () => {
    await start()
    openArena()
    press('ArrowRight')
    expect(opponents()).toHaveAttribute('aria-valuenow', '8')
    expect(title()).toBe('Arena')
  })

  it('goes back to the row it was opened from', async () => {
    await start()
    press('ArrowDown')
    click('Arena')
    press('Escape')
    expect(row('Arena')).toHaveFocus()
  })

  it('is where the menu starts, unless Watch was there last', async () => {
    await start()
    expect(row('Arena')).toHaveFocus()
    click('Watch')
    click('Begin')
    cleanUpGame()
    await start()
    expect(row('Watch')).toHaveFocus()

    click('Arena')
    click('Play')
    cleanUpGame()
    await start()
    expect(row('Arena')).toHaveFocus()
  })

  it('gives the player their own ship again after every crash', async () => {
    const { state, lists, player, frames, safeFrames } = await start()
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    /** How many ships like the player's are drawn, without the lives that are left. */
    const ownShips = () => lists.ships.player.whole.count
    openArena()
    press(' ')
    safeFrames(330)
    expect(ownShips()).toBe(1)

    // Everybody crashes, and the player waits for a new ship.
    for (let i = 0; i < 200 && state.ships.size > 0; i++) {
      for (const ship of [...state.ships.values()]) {
        wasmEngine.spawnRockAt(ship, 2)
      }
      frames()
    }
    expect(state.ships.size).toBe(0)
    wasmEngine.clearRocks()
    for (let i = 0; i < 400 && !player().alive; i++) frames()
    frames(2)
    expect(ownShips()).toBe(1)
  })

  it('pauses like any game', async () => {
    const { state, frames } = await start()
    openArena()
    press(' ')
    frames(100)
    press('Escape')
    expect(rows()).toEqual(['Resume', 'End game', 'High scores', 'Settings'])
    const { now } = state
    frames(20)
    expect(state.now).toBe(now)
    press('Escape')
    frames(2)
    expect(state.mode).toBe('arena')
    expect(state.players.size).toBe(9)
  })

  /** The populations that learn now. */
  const learners = () => [...mocks.evolving.keys()].sort()
  /** The colonies whose envoys fly in the first game with eight opponents. */
  const ENVOYS = COLONY_IDS.slice(0, 8)
  /** Lets the pilots load. */
  const load = async () => {
    await new Promise((resolve) => setTimeout(resolve))
    act(() => {})
  }
  /** Each population that learns has done a generation. */
  const learn = (generation: number, names: readonly string[] = ENVOYS) =>
    act(() => {
      for (const name of names) {
        mocks.reportGeneration(name, {
          champion: { generation, fitness: 0 },
          averages: [1000 * generation],
          elapsedMs: 100,
        })
      }
    })
  const progress = () => [
    screen.queryByText(/^\d+ generations$/)?.textContent,
    screen.queryByText(/^AI average/)?.textContent,
  ]

  it('trains its pilots only while their ships are away', async () => {
    const { startPopulations, closePopulations } = mocks
    const { engine, state, frames, safeFrames } = await start()
    expect(startPopulations).not.toHaveBeenCalled()
    openArena()
    frames(5)
    expect(learners()).toEqual([])

    // At the start of a game, all are on their way.
    press(' ')
    frames()
    expect(learners()).toEqual(ENVOYS.toSorted())
    // The time is over when they are back. The workers know that by themselves.
    safeFrames(330)
    for (const finish of mocks.evolving.values()) finish()
    mocks.evolving.clear()
    await load()
    safeFrames(10)
    expect(learners()).toEqual([])

    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    wasmEngine.killPlayer('opponent-2')
    await load()
    safeFrames(1)
    // Only the world whose ship it was.
    expect(learners()).toEqual(['rust'])

    // Nobody learns while the game stands still.
    press('Escape')
    expect(learners()).toEqual([])
    await load()
    press('Escape')
    safeFrames(1)
    // Only the world whose ship it was.
    expect(learners()).toEqual(['rust'])
    press('Escape')
    click('End game')
    frames(5)
    expect(learners()).toEqual([])

    // The same workers stay for the next game, until the player leaves the arena.
    expect(startPopulations).toHaveBeenCalledOnce()
    expect(closePopulations).not.toHaveBeenCalled()
    press('Escape')
    await load()
    expect(closePopulations).toHaveBeenCalledOnce()
    expect(startPopulations).toHaveBeenCalledOnce()
  })

  it('has no pilots and no workers for a player who is alone', async () => {
    const { startPopulations, newest } = mocks
    stubStorage(new Map([[SETTINGS_KEY, '{"opponents":0}']]))
    const { state, frames } = await start()
    openArena()
    press('Enter')
    frames(10)
    await load()
    expect(state.players.size).toBe(1)
    expect(startPopulations).not.toHaveBeenCalled()
    expect(newest).not.toHaveBeenCalled()
    expect(progress()).toEqual([undefined, undefined])
  })

  it('shows how far its pilots are by now', async () => {
    await start()
    openArena()
    expect(progress()).toEqual([undefined, undefined])
    act(() =>
      mocks.reportGeneration('pale', {
        champion: { generation: 7, fitness: 0 },
        elapsedMs: 100,
      })
    )
    // Progress appears immediately once the first population trains.
    expect(progress()).toEqual(['7 generations', undefined])
    learn(7)
    expect(progress()).toEqual(['56 generations', 'AI average 7,000'])
    press(' ')
    learn(8)
    expect(progress()).toEqual(['64 generations', 'AI average 8,000'])

    press('Escape')
    click('End game')
    press('Escape')
    expect(progress()).toEqual([undefined, undefined])
  })

  it('has in the picture how far they are, and what they learned in a round', async () => {
    const { state, frames, lists } = await start()
    openArena()
    press(' ')
    frames()
    const without = lists.words.count
    learn(7)
    frames()
    expect(lists.words.count).toBeGreaterThan(without + 200)

    /** How much is drawn when the board is open after a round in which nobody made points. */
    const openBoard = () => {
      const wasmEngine = mocks.engine
      if (wasmEngine === undefined) throw new Error('No engine')
      for (const player of state.players.values()) {
        wasmEngine.setPlayerScore(player.id, 0)
      }
      loseRound()
      frames(200)
      return lists.words.count
    }
    learn(8)
    const withNews = openBoard()
    frames(800)
    expect(state.endedAt).toBeNull()
    expect(withNews).toBeGreaterThan(openBoard() + 200)
  })

  it('counts only the pilots that the player meets', async () => {
    await start()
    openArena()
    learn(7)
    const shown = Array.from({ length: 7 }, () => {
      click('Fewer Ships')
      return progress()[0]
    })
    expect(opponents()).toHaveAttribute('aria-valuenow', '1')
    expect(shown.slice(-3)).toEqual([
      '21 generations',
      '14 generations',
      '7 generations',
    ])
  })

  it('shows at once how far the pilots of the last visit are', async () => {
    mocks.newest.mockImplementation(async () => ({
      champion: { generation: 50, fitness: 0 },
      averages: [1500, 1000],
    }))
    await start()
    openArena()
    await load()
    expect(progress()).toEqual(['400 generations', 'AI average 1,250'])
    expect(mocks.newest.mock.calls.flat()).toEqual(COLONY_IDS)
  })

  it('says in the result what they have learned in the game', async () => {
    const { state, frames } = await start()
    openArena()
    learn(1)
    press(' ')
    frames()
    for (let round = 1; round <= 3; round++) {
      learn(1 + round)
      loseRound()
      frames(800)
    }
    const news = () => screen.queryByText(/new generations/)?.textContent
    expect(news()).toBe('24 new generations, AI average 1,000 to 4,000')
    // They go on while the player looks at it, but this does not change any more, and nothing is in the corner.
    learn(9)
    expect(news()).toBe('24 new generations, AI average 1,000 to 4,000')
    expect(progress()).toEqual([undefined, undefined])
  })

  it('starts with new pilots when the player resets them', async () => {
    const { startPopulations, closePopulations } = mocks
    await start()
    openArena()
    learn(20)
    press(' ', 'Escape')
    click('Settings')
    click('Population')
    expect(screen.getByRole('switch', { name: 'Evolution' })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    expect(screen.getByRole('spinbutton', { name: 'Pilots' })).toHaveAttribute(
      'aria-valuetext',
      'Current'
    )
    click('Reset population (160 generations)')
    expect(closePopulations).not.toHaveBeenCalled()
    // Somewhere else and back again: it asks once more.
    act(() => row('Back').focus())
    act(() => row('Press again to reset').focus())
    click('Reset population (160 generations)')
    click('Press again to reset')
    expect(row('Population reset')).toBeInTheDocument()

    await vi.waitFor(() => expect(startPopulations).toHaveBeenCalledTimes(2))
    expect(closePopulations).toHaveBeenCalledOnce()
    act(() => {})
    expect(progress()).toEqual([undefined, undefined])
    learn(1)
    expect(progress()[0]).toBe('8 generations')
  })

  it('toggles Evolution off and switches Pilots to Heroes in Settings → Population', async () => {
    const { startPopulations } = mocks
    await start()
    click('Settings')
    click('Population')
    const evolution = screen.getByRole('switch', { name: 'Evolution' })
    act(() => fireEvent.click(evolution))
    expect(evolution).toHaveAttribute('aria-checked', 'false')
    const pilots = screen.getByRole('spinbutton', { name: 'Pilots' })
    act(() => fireEvent.click(pilots))
    expect(pilots).toHaveAttribute('aria-valuetext', 'Heroes')
    press('Escape')
    expect(row('Population')).toHaveFocus()
    press('Escape')
    openArena()
    press(' ')
    expect(startPopulations).not.toHaveBeenCalled()
  })

  it('trains no more when the game goes', async () => {
    const { startPopulations, closePopulations } = mocks
    const { loseGraphics } = await start()
    openArena()
    press(' ')
    loseGraphics()
    await load()
    expect(startPopulations).toHaveBeenCalledOnce()
    expect(closePopulations).toHaveBeenCalledOnce()
  })

  it('has scores of its own', async () => {
    const game = await start()
    openArena()
    press(' ')
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    wasmEngine.setPlayerScore(game.player().id, 700)
    press('Escape')
    click('End game')
    expect(title()).toBe('Result')
    press('a', 'c', 'e', 'ArrowDown', 'Enter')
    expect(title()).toBe('Arena')
    expect(screen.getByText('Score 700, new best')).toBeInTheDocument()
    expect(row('Play')).toHaveFocus()
    expect(game.state.players.has('player-1')).toBe(false)
    expect(game.state.players.size).toBe(TITLE_OPPONENTS)

    press(' ')
    expect(game.state.players.size).toBe(9)
    expect(game.player().score).toBe(0)
    press('Escape')
    click('End game')
    press('Escape')
    expect(screen.queryByText(/^Score/)).toBeNull()

    click('High scores')
    const table = (name: string) =>
      within(screen.getByRole('region', { name })).queryAllByRole('row')
    expect(table('With opponents')[1]).toHaveTextContent('ACE')
    expect(table('Alone')).toEqual([])
    expect(screen.getByText('No scores yet')).toBeInTheDocument()
  })

  it('sends other envoys to the next game, and counts their turns', async () => {
    const { engine, state, frames, safeFrames } = await start()
    openArena()
    const from = () =>
      [...state.players.values()].slice(1).map((player) => player.from)
    press(' ')
    expect(from()).toEqual(ENVOYS)
    safeFrames(330)

    /** A rock hits the ship of the opponent from this world, as soon as it has one. */
    const crash = (world: string) => {
      const pilot = [...state.players.values()].find((p) => p.from === world)
      for (let i = 0; i < 600 && !pilot?.alive; i++) safeFrames(1)
      expect(pilot?.alive).toBe(true)
      for (let i = 0; i < 200 && pilot?.alive; i++) {
        const wasmEngine = mocks.engine
        if (wasmEngine === undefined) throw new Error('No engine')
        const ship = state.ships.get(pilot.shipId ?? '')
        wasmEngine.clearRocks()
        if (ship !== undefined) wasmEngine.spawnRockAt(ship, 2)
        frames()
      }
      expect(pilot?.alive).toBe(false)
    }
    for (let ships = 0; ships < 4; ships++) crash('rust')
    const { standings } = JSON.parse(localStorage.getItem(LEAGUE_KEY) ?? '')
    expect(standings.rust).toEqual({
      turns: [expect.any(Number)],
      points: 0,
      lost: 0,
    })

    press('Escape')
    click('End game')
    press(' ')
    expect(from().slice(0, 2)).toEqual(COLONY_IDS.slice(8))
  })

  it('is on the world that the address asks for', async () => {
    window.history.replaceState({}, '', '/?world=pale')
    onTestFinished(() => window.history.replaceState({}, '', '/'))
    const { state } = await start()
    openArena()
    const world = screen.getByRole('spinbutton', { name: 'World' })
    expect(world).toHaveAttribute('aria-valuetext', 'Pale')
    press(' ')
    expect(state.world).toEqual(worldOf('pale'))
    // The player and the eight that the row says, also on a small world.
    expect(state.players.size).toBe(9)
  })

  it('does not leave its crowd of rocks behind the title', async () => {
    const { state, player, frames, engine } = await start()
    const atFirst = state.rocks.size
    openArena()
    press(' ')
    frames(2)
    // Out of sight, on the other side of the globe. The title keeps the rocks that are on screen.
    const ship = state.ships.get(player().shipId ?? '')
    if (ship === undefined) throw new Error('No ship')
    const farAway = { x: -ship.x, y: -ship.y, z: -ship.z }
    const crowd = 150
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    for (let i = 0; i < crowd; i++) {
      wasmEngine.spawnRockAt(farAway, 2)
    }
    expect(state.rocks.size).toBeGreaterThanOrEqual(crowd)
    press('Escape')
    click('End game')
    engine.tick({}, 600)
    frames(40)
    expect(state.rocks.size).toBeLessThan(atFirst + 10)
  })
})

describe('overseer', () => {
  const openOverseer = () => press('ArrowDown', 'ArrowDown', 'Enter')
  const word = (name: string) => screen.getByRole('spinbutton', { name })
  /** Everything in the world that has a place, in a form that a test can compare. */
  const placesIn = ({ state }: Game) =>
    [...state.ships.values(), ...state.rocks.values()].map(
      ({ id, x, y, z }) => ({ id, x, y, z })
    )

  it('has a short screen, where one key starts the game', async () => {
    const game = await start()
    openOverseer()
    expect(title()).toBe('Watch')
    expect(row('Begin')).toHaveFocus()
    expect(word('Ships')).toHaveAttribute('aria-valuetext', 'High')
    expect(word('Rocks')).toHaveAttribute('aria-valuetext', 'High')

    press(' ')
    expect(menuIsOpen()).toBe(false)
    expect(game.state.mode).toBe('overseer')
    // 1 viewer slot (no ship) + 24 pilots on Home at High.
    expect(game.state.players.size).toBe(25)
    expect(game.player().alive).toBe(false)
    expect(game.player().shipId).toBeNull()
    expect(game.state.globeRocks).toBe(96)
    game.frames(400)
    expect(game.state.ships.size).toBeGreaterThan(15)
    expect(game.player().shipId).toBeNull()
  })

  it('remembers the ships and the rocks, and leaves those of the arena alone', async () => {
    await start()
    openOverseer()
    click('Next Ships')
    click('Next Rocks')

    cleanUpGame()
    const { state } = await start()
    openOverseer()
    expect(word('Ships')).toHaveAttribute('aria-valuetext', 'Max')
    expect(word('Rocks')).toHaveAttribute('aria-valuetext', 'Max')
    press('Enter')
    // 1 viewer slot + 36 pilots on Home at Max.
    expect(state.players.size).toBe(37)
    expect(state.globeRocks).toBe(144)
    press('Escape')
    click('Leave')
    click('Arena')
    expect(word('Rocks')).toHaveAttribute('aria-valuetext', 'Medium')
  })

  it('shows no player score or lives, and shows the top-10 opponent scoreboard', async () => {
    const game = await start()
    play()
    game.frames()
    expect(game.lists.words.count).toBeGreaterThan(0)
    press('Escape')
    click('End game')
    press('Escape')

    click('Watch')
    press('Enter')
    game.frames(2)
    expect(screen.getByRole('list', { name: 'Opponents' })).toBeInTheDocument()
    const items = within(
      screen.getByRole('list', { name: 'Opponents' })
    ).getAllByRole('listitem')
    expect(items).toHaveLength(10)
  })

  it('goes on in the same world after another game', async () => {
    const game = await start()
    openOverseer()
    press(' ')
    game.frames(400)
    const { now } = game.state
    const places = placesIn(game)

    press('Escape')
    expect(rows()).toEqual(['Resume', 'Leave', 'High scores', 'Settings'])
    click('Leave')
    // No result, and the menu is on the row where the world is.
    expect(title()).toBe('Hexagonoids')
    expect(row('Watch')).toHaveFocus()
    expect(screen.queryByText(/^Score/)).toBeNull()
    expect(game.state.players.has('player-1')).toBe(false)
    expect(game.state.players.size).toBe(TITLE_OPPONENTS)
    game.frames(50)

    click('Arena')
    click('Play')
    game.frames(50)
    press('Escape')
    click('End game')
    press('Escape')
    click('Watch')
    press('Enter')
    expect(game.state.now).toBe(now)
    expect(placesIn(game)).toEqual(places)
    game.frames(5)
    expect(game.state.now).toBe(now + 80)
  })

  it('changes the world that is there, and starts no new one', async () => {
    const game = await start()
    openOverseer()
    press('Enter')
    game.frames(400)
    const before = new Set(placesIn(game).map(({ id }) => id))
    press('Escape')
    click('Leave')

    click('Watch')
    click('Previous Ships')
    click('Next Rocks')
    click('Begin')
    // 1 viewer slot + 16 pilots on Home at Med.
    expect(game.state.players.size).toBe(17)
    const after = placesIn(game).map(({ id }) => id)
    expect(after.length).toBeGreaterThan(20)
    expect(after.filter((id) => !before.has(id))).toEqual([])
    const rocks = game.state.rocks.size
    game.frames(2)
    expect(game.state.rocks.size).toBeGreaterThan(rocks)
  })

  describe('the map of the worlds', () => {
    const openMap = async () => {
      const game = await start()
      openOverseer()
      press('Enter')
      game.frames(60)
      press('v', 'v', 'v')
      game.frames(150)
      return game
    }
    const chosen = () => screen.queryByRole('status')?.textContent

    it('stops this world while one looks at another, and flies down there', async () => {
      const game = await openMap()
      const { state } = game
      expect(chosen()).toBe('Home')
      const { now } = state
      game.frames(5)
      // The world on the screen goes on.
      expect(state.now).toBe(now + 80)

      const places = placesIn(game)
      press('ArrowRight', 'ArrowRight')
      game.frames(100)
      expect(chosen()).toBe('Rust')
      expect(state.now).toBe(now + 80)
      expect(placesIn(game)).toEqual(places)
      expect(state.world.id).toBe('home')

      press('ArrowUp')
      expect(state.world.id).toBe('rust')
      expect(state.mode).toBe('overseer')
      expect(game.player().alive).toBe(false)
      expect(game.player().shipId).toBeNull()
      game.frames(150)
      expect(chosen()).toBe('')
      const camera = game.lastCommit()?.[0].camera
      expect(camera?.focus).toBeUndefined()
      expect(camera?.distance).toBeLessThan(state.world.radius + 5)
      // The key that brought the player here does not start the engine.
      expect(game.player().thrustPressedAt).toBeNull()

      // The other world is still there, just as it was.
      press('v', 'v', 'v', 'ArrowLeft', 'ArrowLeft')
      game.frames(100)
      press('ArrowUp')
      expect(state.world.id).toBe('home')
      expect(state.now).toBe(now + 80)
      expect(placesIn(game)).toEqual(places)
    })

    it('goes back to the same world with V', async () => {
      const game = await openMap()
      const places = placesIn(game)
      press('ArrowLeft')
      game.frames(50)
      press('v')
      expect(game.state.world.id).toBe('home')
      expect(placesIn(game).map(({ id }) => id)).toEqual(
        places.map(({ id }) => id)
      )
      game.frames(200)
      expect(game.lastCommit()?.[0].stand).toBeUndefined()
    })

    it('has the pilots of each world on it, with the same workers', async () => {
      const game = await openMap()
      expect(mocks.newest.mock.calls.flat().sort()).toEqual(
        [...COLONY_IDS].sort()
      )
      press('ArrowRight', 'ArrowUp')
      expect(game.state.world.id).toBe('pale')
      expect(mocks.newest).toHaveBeenCalledWith('pale')
      await vi.waitFor(() => {
        game.frames(1)
        expect([...mocks.evolving.keys()]).toEqual(['pale'])
      })
      act(() =>
        mocks.reportGeneration('pale', {
          champion: { generation: 7, fitness: 0 },
          elapsedMs: 100,
        })
      )
      expect(screen.getByText('7 generations')).toBeInTheDocument()
      expect(mocks.startPopulations).toHaveBeenCalledOnce()
      expect(mocks.closePopulations).not.toHaveBeenCalled()
    })

    it('leaves the other games on Home, and brings the overseer back to the last world', async () => {
      const game = await openMap()
      press('ArrowRight', 'ArrowUp')
      expect(game.state.world.id).toBe('pale')
      game.frames(100)
      const { now } = game.state
      press('Escape')
      click('Leave')
      click('Arena')
      click('Play')
      expect(game.state.world.id).toBe('home')
      // Only the overseer can go to other worlds.
      press('v', 'v', 'v')
      game.frames(5)
      expect(chosen()).toBe('')
      press('Escape')
      click('End game')
      press('Escape')
      click('Watch')
      press('Enter')
      expect(game.state.world.id).toBe('pale')
      expect(game.state.now).toBe(now)
    })

    it('closes when one leaves from there', async () => {
      const game = await openMap()
      press('ArrowRight')
      game.frames(20)
      press('Escape')
      click('Leave')
      game.frames(200)
      expect(chosen()).toBe('')
      expect(game.lastCommit()?.[0].stand).toBeUndefined()
      expect(game.state.world.id).toBe('home')
    })
  })

  it('has pilots that learn', async () => {
    const { startPopulations, closePopulations } = mocks
    stubStorage()
    const { frames } = await start()
    click('Watch')
    expect(startPopulations).toHaveBeenCalledOnce()
    press('Enter')
    frames()
    expect([...mocks.evolving.keys()].sort()).toEqual([...COLONY_IDS].sort())
    act(() => {
      for (const colony of COLONY_IDS) {
        mocks.reportGeneration(colony, {
          champion: { generation: 5, fitness: 0 },
          elapsedMs: 100,
        })
      }
    })
    expect(screen.getByText('50 generations')).toBeInTheDocument()

    press('Escape')
    expect(mocks.evolving.size).toBe(0)
    click('Leave')
    await new Promise((resolve) => setTimeout(resolve))
    expect(closePopulations).toHaveBeenCalledOnce()
    expect(screen.queryByText(/ generations$/)).toBeNull()
  })
})

describe('without working audio', () => {
  const SOUNDS = '../../src/components/hexagonoids/sound/Sounds'

  beforeEach(() => {
    mocks.mountAudio = true
  })
  afterEach(() => {
    mocks.mountAudio = false
    vi.doUnmock(SOUNDS)
  })

  it.each([
    ['the browser has no Web Audio', () => {}],
    [
      'the sounds do not download',
      () =>
        vi.doMock(SOUNDS, () => {
          throw new Error('Failed to fetch')
        }),
    ],
  ])('the game goes on when %s', async (_, breakAudio) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    breakAudio()
    const game = await start()
    // The first key loads the audio.
    play()
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith(
        'Playing without sound:',
        expect.anything()
      )
    }, 10_000)

    breakRock(game)
    press('Escape')
    expect(row('Resume')).toHaveFocus()
    press('Escape')
    endGame(game, 4200)
    waitAMoment()
    press('Escape')
    expect(screen.getByText('Score 4200, new best')).toBeInTheDocument()
    press(' ')
    expect(menuIsOpen()).toBe(false)
  })
})
