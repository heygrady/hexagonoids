import {
  copyGame,
  createGame,
  EARTH,
  defaultPlayerState,
  type EngineHooks,
  type EngineInstance,
  fireBullet,
  killPlayer,
  type PlayerInputState,
  pointAround,
  restartGame,
  spawnRock,
  spawnShip,
  startFromCopy,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import type { LazyAudioProps } from '@heygrady/solid-tone'
import { render } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  setSoundOn: undefined as ((on: boolean) => void) | undefined,
  setPaused: undefined as ((paused: boolean) => void) | undefined,
  frames: new Set<() => void>(),
  engine: undefined as EngineInstance | undefined,
  hooks: {} as EngineHooks,
  setInView: undefined as ((inView: boolean) => void) | undefined,
  audio: undefined as LazyAudioProps | undefined,
  /** The camera. It changes only when a test moves it. */
  view: {} as View,
  map: { isOpen: false },
  play: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
}))

vi.mock('@heygrady/solid-tone', () => ({
  play: mocks.play,
  hold: mocks.hold,
  release: mocks.release,
  LazyAudio: (props: LazyAudioProps) => {
    mocks.audio = props
    return null
  },
}))
vi.mock('../../src/components/hexagonoids/menu/GameScreenProvider', () => {
  const [paused, setPaused] = createSignal(false)
  mocks.setPaused = setPaused
  return { useGameScreen: () => ({ paused }) }
})
vi.mock('../../src/components/hexagonoids/menu/SettingsProvider', () => {
  const [sound, setSoundOn] = createSignal(true)
  mocks.setSoundOn = setSoundOn
  return { useSettings: () => ({ settings: () => ({ sound: sound() }) }) }
})
vi.mock('../../src/components/hexagonoids/canvas/GameCanvas', () => {
  const [inView, setInView] = createSignal(true)
  mocks.setInView = setInView
  return { useInView: () => inView }
})
vi.mock('../../src/components/hexagonoids/engine/FrameProvider', () => ({
  onPicture: (look: () => void) => mocks.frames.add(look),
  useFrame: () => ({ map: mocks.map, view: mocks.view }),
}))
vi.mock('../../src/components/hexagonoids/engine/EngineProvider', () => ({
  useEngine: () => mocks.engine,
  useEngineEvent: (name: keyof EngineHooks, listener: never) => {
    mocks.hooks[name] = listener
  },
}))

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import {
  createView,
  lookAt,
  type View,
} from '../../src/components/hexagonoids/frame/view'
import { GameSound } from '../../src/components/hexagonoids/sound/GameSound'

const { play, hold, release } = mocks
let cleanUp = () => {}
function renderSound() {
  cleanUp = render(() => <GameSound />, document.body)
  flush()
}

function engine() {
  if (mocks.engine === undefined) throw new Error('No game')
  return mocks.engine
}

/** One frame: the real engine moves on, then the sound looks at the result. */
function tick(input: Partial<PlayerInputState> = {}, milliseconds = 16) {
  const inputs = {
    left: false,
    right: false,
    thrust: false,
    fire: false,
    ...input,
  }
  engine().tick({ [DEFAULT_PLAYER_ID]: inputs }, milliseconds, mocks.hooks)
  for (const frame of mocks.frames) frame()
}

/** Drop a rock on the ship and let the engine find the crash. */
function crash() {
  engine().mutate((state) => {
    state.rocks.clear()
    for (const ship of state.ships.values()) {
      spawnRock(state, ship, 2, engine().rng)
    }
  })
  tick({ thrust: true })
}

function startThrusting() {
  renderSound()
  tick({ thrust: true })
  expect(hold).toHaveBeenLastCalledWith('thruster')
  hold.mockClear()
  release.mockClear()
}

beforeEach(() => {
  mocks.setPaused?.(false)
  mocks.setInView?.(true)
  flush()
  mocks.hooks = {}
  mocks.frames.clear()
  mocks.map.isOpen = false
  Object.assign(mocks.view, createView(EARTH, 1280, 720))
  mocks.engine = createGame({ mode: 'single', seed: 'sound' })
  engine().mutate((state) => {
    restartGame(state, DEFAULT_PLAYER_ID, engine().rng)
    state.rocks.clear()
  })
  // New ships cannot be hit for the first few seconds.
  engine().state.now += 5000
})

afterEach(() => {
  cleanUp()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

describe('events', () => {
  it('is silent about old shots when the clock goes back', () => {
    renderSound()
    tick({ fire: true })
    const copy = copyGame(engine().state)
    play.mockClear()
    tick({}, 500)

    startFromCopy(engine().state, copy)
    tick()
    tick()
    expect(play).not.toHaveBeenCalled()
    tick({}, 200)
    tick({ fire: true })
    expect(play).toHaveBeenCalledExactlyOnceWith('shot')
  })

  it('is silent about old shots in another world', () => {
    renderSound()
    tick({ fire: true })
    play.mockClear()
    const { state } = engine()
    for (const ship of state.ships.values()) ship.firedAt = state.now + 1
    state.world = worldOf('mars')
    tick()
    expect(play).not.toHaveBeenCalled()
  })

  it('is silent on the map of the worlds', () => {
    startThrusting()
    mocks.map.isOpen = true
    tick()
    expect(release).toHaveBeenCalledWith('thruster')
    play.mockClear()
    crash()
    expect(play).not.toHaveBeenCalled()
  })

  it('plays each shot once', () => {
    renderSound()
    tick({ fire: true })
    tick({ fire: true })
    expect(play).toHaveBeenCalledExactlyOnceWith('shot')

    tick({ fire: true }, 200)
    expect(play).toHaveBeenCalledTimes(2)
  })

  it.each([
    [2, 'rock-break-large'],
    [1, 'rock-break-medium'],
    [0, 'rock-break-small'],
  ] as const)('rock size %i plays %s', (size, id) => {
    renderSound()
    tick({ fire: true })
    play.mockClear()
    engine().mutate((state) => {
      for (const bullet of state.bullets.values()) {
        spawnRock(state, bullet, size, engine().rng)
      }
    })
    tick()

    expect(play).toHaveBeenCalledExactlyOnceWith(id)
  })

  it('plays the ship being destroyed', () => {
    renderSound()
    crash()

    expect(play).toHaveBeenCalledExactlyOnceWith('ship-destroyed')
  })
})

describe('other ships', () => {
  /** An opponent this many degrees from the player. */
  const addOpponent = (degrees: number) => {
    engine().mutate((state) => {
      state.mode = 'arena'
      const own = [...state.ships.values()][0]
      if (own === undefined) throw new Error('No ship')
      const place = pointAround(own, 0, (degrees * Math.PI) / 180)
      const ship = spawnShip(state, 'opponent-1', place, engine().rng)
      state.players.set('opponent-1', {
        ...defaultPlayerState,
        id: 'opponent-1',
        shipId: ship.id,
        opponent: true,
      })
    })
  }
  const others = { left: false, right: false, thrust: true, fire: true }
  const tickOpponent = () => {
    engine().tick({ 'opponent-1': others }, 16, mocks.hooks)
    for (const frame of mocks.frames) frame()
  }

  it('are quiet when they are near', () => {
    renderSound()
    addOpponent(7)
    tickOpponent()
    expect(play).toHaveBeenCalledExactlyOnceWith('other-shot', {
      velocity: expect.closeTo(0.3, 2),
    })
    expect(hold).toHaveBeenCalledExactlyOnceWith('other-thruster')
  })

  it('are not heard from far away', () => {
    renderSound()
    addOpponent(40)
    tickOpponent()
    expect(play).not.toHaveBeenCalled()
    expect(hold).not.toHaveBeenCalled()
  })

  it('are heard from where the camera is, after a round', () => {
    renderSound()
    addOpponent(40)
    const { state } = engine()
    const opponent = [...state.ships.values()].at(-1)
    if (opponent === undefined) throw new Error('No opponent')
    lookAt(mocks.view, opponent)
    tickOpponent()
    expect(hold).not.toHaveBeenCalled()

    const player = state.players.get(DEFAULT_PLAYER_ID)
    if (player === undefined) throw new Error('No player')
    player.lives = 0
    killPlayer(state, player.id)
    tickOpponent()
    expect(hold).toHaveBeenCalledExactlyOnceWith('other-thruster')
  })

  it('stop with the game', () => {
    renderSound()
    addOpponent(7)
    tickOpponent()
    mocks.setPaused?.(true)
    flush()
    expect(release).toHaveBeenLastCalledWith('other-thruster')
  })

  it('break rocks more quietly than the player', () => {
    renderSound()
    addOpponent(7)
    tickOpponent()
    play.mockClear()
    engine().mutate((state) => {
      for (const bullet of state.bullets.values()) {
        spawnRock(state, bullet, 2, engine().rng)
      }
    })
    tick()
    expect(play).toHaveBeenCalledExactlyOnceWith('rock-break-large', {
      velocity: expect.any(Number),
    })
  })

  it.each([
    ['softly when somebody else did it', 'opponent-2', { velocity: 0.3 }],
    ['with a bang when the player did it', DEFAULT_PLAYER_ID, undefined],
  ])('are lost %s', (_, shooter, options) => {
    renderSound()
    addOpponent(7)
    tick()
    const { state } = engine()
    const [own, other] = [...state.ships.values()]
    if (own === undefined || other === undefined) throw new Error('No ships')
    engine().mutate(() => {
      const bullet = fireBullet(state, own, engine().rng)
      if (bullet == null) throw new Error('No bullet')
      bullet.playerId = shooter
    })
    const bullet = [...state.bullets.values()][0]
    if (bullet === undefined) throw new Error('No bullet')
    mocks.hooks.onCollision?.(
      { id: bullet.id, type: 'bullet' },
      { id: other.id, type: 'ship' },
      'bullet-ship'
    )
    const expected =
      options === undefined
        ? ['other-ship-destroyed']
        : ['other-ship-destroyed', { velocity: expect.closeTo(0.3, 2) }]
    expect(play).toHaveBeenCalledExactlyOnceWith(...expected)
  })
})

describe('thruster', () => {
  it('holds while the engine burns, and stops with the key', () => {
    startThrusting()
    tick({ thrust: true })
    expect(release).not.toHaveBeenCalledWith('thruster')

    tick()
    expect(release).toHaveBeenCalledWith('thruster')
  })

  it.each([
    ['the ship is destroyed', 1],
    ['the game is over', 0],
  ])('stops when %s', (_, lives) => {
    startThrusting()
    for (const player of engine().state.players.values()) player.lives = lives
    crash()
    tick({ thrust: true })

    expect(engine().state.endedAt === null).toBe(lives > 0)
    expect(release).toHaveBeenCalledWith('thruster')
    expect(hold).not.toHaveBeenCalled()
  })

  it('stops when the game pauses', () => {
    startThrusting()
    // At once: a paused game draws no more pictures.
    mocks.setPaused?.(true)
    flush()
    expect(release).toHaveBeenCalledWith('thruster')
  })

  it('stops when the game is scrolled out of view', () => {
    startThrusting()
    mocks.setInView?.(false)
    flush()

    expect(release).toHaveBeenCalledWith('thruster')
  })
})

it('is silent when the player turns sound off', () => {
  renderSound()
  expect(mocks.audio?.muted).toBe(false)
  mocks.setSoundOn?.(false)
  flush()
  expect(mocks.audio?.muted).toBe(true)
  mocks.setSoundOn?.(true)
  flush()
  expect(mocks.audio?.muted).toBe(false)
})
