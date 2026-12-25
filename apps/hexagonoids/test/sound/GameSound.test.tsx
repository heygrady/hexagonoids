import {
  createGame,
  type EngineHooks,
  type EngineInstance,
  type PlayerInputState,
  restartGame,
  spawnRock,
} from '@heygrady/hexagonoids-engine'
import type { LazyAudioProps } from '@heygrady/solid-tone-core'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { map } from 'nanostores'
import { createEffect } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  appMode: 'play',
  hint: undefined as boolean | undefined,
  frames: new Set<() => void>(),
  engine: undefined as EngineInstance | undefined,
  hooks: {} as EngineHooks,
  scene: undefined as unknown,
  audio: undefined as LazyAudioProps | undefined,
  play: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
}))

vi.mock('@heygrady/solid-tone-core', () => ({
  play: mocks.play,
  hold: mocks.hold,
  release: mocks.release,
  LazyAudio: (props: LazyAudioProps) => {
    mocks.audio = props
    return null
  },
}))
vi.mock('../../src/components/hexagonoids/modes/AppModeProvider', () => ({
  useAppMode: () => ({ appMode: () => mocks.appMode }),
}))
vi.mock('../../src/components/hexagonoids/sound/SoundHint', () => ({
  SoundHint: (props: { on: boolean }) => {
    createEffect(() => {
      mocks.hint = props.on
    })
    return null
  },
}))
vi.mock('../../src/components/solid-babylon/hooks/onBeforeRender', () => ({
  onBeforeRender: (frame: () => void) => mocks.frames.add(frame),
}))
vi.mock('../../src/components/solid-babylon/hooks/useScene', () => ({
  useSceneStore: () => [mocks.scene],
}))
vi.mock('@heygrady/hexagonoids-engine/solid', () => ({
  useGameState: () => mocks.engine,
}))
vi.mock('../../src/components/hexagonoids/engine/EngineProvider', () => ({
  useEngineEvent: (name: keyof EngineHooks, listener: never) => {
    mocks.hooks[name] = listener
  },
}))

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import { GameSound } from '../../src/components/hexagonoids/sound/GameSound'
import { STORAGE_KEY } from '../../src/components/hexagonoids/sound/soundPreference'

const { play, hold, release } = mocks
let scene = map({ running: true })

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
  render(() => <GameSound />)
  tick({ thrust: true })
  expect(hold).toHaveBeenLastCalledWith('thruster')
  hold.mockClear()
  release.mockClear()
}

beforeEach(() => {
  // Newer Node versions have an unusable localStorage of their own.
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  mocks.appMode = 'play'
  mocks.hooks = {}
  mocks.frames.clear()
  scene = map({ running: true })
  mocks.scene = scene
  mocks.engine = createGame({ mode: 'single', seed: 'sound' })
  engine().mutate((state) => {
    restartGame(state, DEFAULT_PLAYER_ID, engine().rng)
    state.rocks.clear()
  })
  // New ships cannot be hit for the first few seconds.
  engine().state.now += 5000
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('events', () => {
  it('plays each shot once', () => {
    render(() => <GameSound />)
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
    render(() => <GameSound />)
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
    render(() => <GameSound />)
    crash()

    expect(play).toHaveBeenCalledExactlyOnceWith('ship-destroyed')
  })
})

describe('thruster', () => {
  it('holds while the engine burns, and stops with the key', () => {
    startThrusting()
    tick({ thrust: true })
    expect(release).not.toHaveBeenCalled()

    tick()
    expect(release).toHaveBeenLastCalledWith('thruster')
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
    expect(release).toHaveBeenLastCalledWith('thruster')
    expect(hold).not.toHaveBeenCalled()
  })

  it('stops when the game pauses', () => {
    startThrusting()
    scene.setKey('running', false)

    expect(release).toHaveBeenLastCalledWith('thruster')
  })
})

describe('mute key', () => {
  const pressM = (init = {}) => fireEvent.keyDown(window, { key: 'm', ...init })

  it('mutes, and is remembered', () => {
    render(() => <GameSound />)
    expect(mocks.hint).toBe(true)
    expect(mocks.audio?.muted).toBe(false)

    pressM()
    expect(mocks.hint).toBe(false)
    expect(mocks.audio?.muted).toBe(true)

    cleanup()
    render(() => <GameSound />)
    expect(mocks.audio?.muted).toBe(true)
  })

  it('leaves browser shortcuts alone', () => {
    render(() => <GameSound />)
    pressM({ metaKey: true })

    expect(mocks.hint).toBe(true)
  })

  it('ignores a broken saved setting', () => {
    localStorage.setItem(STORAGE_KEY, 'null')
    render(() => <GameSound />)

    expect(mocks.hint).toBe(true)
  })

  it.each(['observe', 'spawn-debug'])('starts muted in %s', (mode) => {
    mocks.appMode = mode
    render(() => <GameSound />)
    expect(mocks.audio?.muted).toBe(true)

    pressM()
    expect(mocks.audio?.muted).toBe(false)
    pressM()
    expect(mocks.audio?.muted).toBe(true)
  })
})

it('says sound is off when audio cannot be used', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  render(() => <GameSound />)
  mocks.audio?.onError?.(new Error('No Web Audio'))

  expect(mocks.hint).toBe(false)
  expect(warn).toHaveBeenCalledOnce()
})
