import {
  createGame,
  type EngineHooks,
  type EngineInstance,
  type PlayerInputState,
  restartGame,
  spawnRock,
} from '@heygrady/hexagonoids-engine'
import type { LazyAudioProps } from '@heygrady/solid-tone-core'
import { cleanup, render } from '@solidjs/testing-library'
import { map } from 'nanostores'
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  setSoundOn: undefined as ((on: boolean) => void) | undefined,
  setPaused: undefined as ((paused: boolean) => void) | undefined,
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
vi.mock('../../src/components/hexagonoids/menu/GameScreenProvider', () => {
  const [paused, setPaused] = createSignal(false)
  mocks.setPaused = setPaused
  return { useGameScreen: () => ({ paused }) }
})
vi.mock('../../src/components/hexagonoids/menu/SettingsProvider', () => {
  const [soundOn, setSoundOn] = createSignal(true)
  mocks.setSoundOn = setSoundOn
  return { useSettings: () => ({ soundOn }) }
})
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
  mocks.setPaused?.(false)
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

  it('stops when the game pauses, and stays off', () => {
    startThrusting()
    // At once: a hidden tab draws no more frames.
    mocks.setPaused?.(true)
    expect(release).toHaveBeenLastCalledWith('thruster')

    for (const frame of mocks.frames) frame()
    expect(hold).not.toHaveBeenCalled()
  })

  it('stops when the game is scrolled out of view', () => {
    startThrusting()
    scene.setKey('running', false)

    expect(release).toHaveBeenLastCalledWith('thruster')
  })
})

it('is silent when the player turns sound off', () => {
  render(() => <GameSound />)
  expect(mocks.audio?.muted).toBe(false)
  mocks.setSoundOn?.(false)
  expect(mocks.audio?.muted).toBe(true)
  mocks.setSoundOn?.(true)
  expect(mocks.audio?.muted).toBe(false)
})

it('carries on when audio cannot be used', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  render(() => <GameSound />)
  mocks.audio?.onError?.(new Error('No Web Audio'))
  expect(warn).toHaveBeenCalledOnce()
})
