import { type JSX, render } from '@solidjs/web'
import { createSignal, flush, onCleanup } from 'solid-js'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  setMusicOn: (_: boolean) => {},
  setPaused: (_: boolean) => {},
  room: undefined as { paused: boolean } | undefined,
  song: undefined as { playing: boolean } | undefined,
  songs: { made: 0, gone: 0 },
  isBroken: false,
}))

vi.mock('@heygrady/solid-tone/components', () => ({
  Destination: (props: { children: JSX.Element }) => <>{props.children}</>,
}))
vi.mock('@heygrady/solid-tone/primitives', () => ({ useUpstream: () => null }))
vi.mock('../../src/components/hexagonoids/menu/GameScreenProvider', () => {
  const [paused, setPaused] = createSignal(false)
  mocks.setPaused = setPaused
  return {
    useGameScreen: () => ({
      paused,
      screen: () => ({ phase: 'title', sub: null }),
    }),
  }
})
vi.mock('../../src/components/hexagonoids/engine/EngineProvider', () => ({
  useEngine: () => ({ state: { world: { id: 'home' } } }),
}))
vi.mock('../../src/components/hexagonoids/menu/SettingsProvider', () => {
  const [music, setMusicOn] = createSignal(true)
  mocks.setMusicOn = setMusicOn
  return {
    useSettings: () => ({
      settings: () => ({ music: music(), musicVolume: 8 }),
    }),
  }
})
vi.mock('../../src/components/hexagonoids/music/useMoods', () => ({
  useMusicDirector: () => ({
    moods: () => ({ energy: 0.5, brightness: 0.5, space: 0.5 }),
    cue: () => 'cruise',
    track: () => ({
      sheet: 'nightdrive-1',
      style: 'nightdrive',
      rig: 'nightdrive',
      tempoBars: 8,
    }),
    seed: 42,
  }),
}))
vi.mock('../../src/components/hexagonoids/music/MusicRoom', () => ({
  MusicRoom: (props: { paused: boolean; children: JSX.Element }) => {
    mocks.room = props
    return <>{props.children}</>
  },
}))
vi.mock('../../src/components/hexagonoids/music/Song', () => ({
  default: (props: { playing: boolean }) => {
    if (mocks.isBroken) throw new Error('No synthesizer')
    mocks.song = props
    mocks.songs.made++
    onCleanup(() => mocks.songs.gone++)
    return null
  },
}))
vi.mock('@heygrady/tone-session/stingers', () => ({
  StingerPlayer: () => null,
}))

import { GameMusic } from '../../src/components/hexagonoids/music/GameMusic'

let cleanUp = () => {}
const renderMusic = () => {
  cleanUp = render(() => <GameMusic />, document.body)
  flush()
}
const song = () =>
  vi.waitFor(() => {
    flush()
    if (mocks.song === undefined) throw new Error('No music')
    return mocks.song
  })

function hideTab(hidden: boolean) {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  document.dispatchEvent(new Event('visibilitychange'))
  flush()
}

beforeEach(() => {
  mocks.setMusicOn(true)
  mocks.setPaused(false)
  mocks.isBroken = false
  mocks.song = undefined
  mocks.songs = { made: 0, gone: 0 }
  flush()
})
afterEach(() => {
  cleanUp()
  vi.restoreAllMocks()
})

it('is one piece of music through pauses, the switch and other tabs', async () => {
  renderMusic()
  expect((await song()).playing).toBe(true)

  mocks.setPaused(true)
  flush()
  expect(mocks.room?.paused).toBe(true)
  expect(mocks.song?.playing).toBe(true)
  mocks.setPaused(false)
  flush()
  expect(mocks.room?.paused).toBe(false)

  mocks.setMusicOn(false)
  flush()
  expect(mocks.song?.playing).toBe(false)
  mocks.setMusicOn(true)
  flush()
  expect(mocks.song?.playing).toBe(true)

  hideTab(true)
  expect(mocks.song?.playing).toBe(false)
  hideTab(false)
  expect(mocks.song?.playing).toBe(true)
  expect(mocks.songs).toEqual({ made: 1, gone: 0 })
})

it('loads only when the player wants it', async () => {
  mocks.setMusicOn(false)
  flush()
  renderMusic()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
  expect(mocks.songs.made).toBe(0)

  mocks.setMusicOn(true)
  flush()
  expect((await song()).playing).toBe(true)
})

it('says so when it cannot play, and breaks nothing', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  mocks.isBroken = true
  renderMusic()
  await vi.waitFor(() => {
    flush()
    expect(warn).toHaveBeenCalledWith(
      'Playing without music:',
      expect.objectContaining({ message: 'No synthesizer' })
    )
  })
})
