import type { WorldId } from '@heygrady/hexagonoids-engine'
import type { MusicCue } from '@heygrady/tone-session'
import type { StingerKind } from '@heygrady/tone-session/stingers'
import { type JSX, render } from '@solidjs/web'
import { createEffect, createSignal, flush, onCleanup, untrack } from 'solid-js'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

import type {
  Phase,
  SubScreen,
} from '../../src/components/hexagonoids/menu/screenState'
import { planetSeedSalt } from '../../src/components/hexagonoids/music/moods'

const mocks = vi.hoisted(() => ({
  setMusicOn: (_: boolean) => {},
  setPaused: (_: boolean) => {},
  setScreen: (_: { phase: Phase; sub: SubScreen | null }) => {},
  setCue: (_: MusicCue) => {},
  setWorldId: (_: WorldId) => {},
  room: undefined as { paused: boolean } | undefined,
  song: undefined as
    | { playing: boolean; transitionStyle?: string | undefined }
    | undefined,
  stinger: undefined as
    | { beatQuantize?: boolean; tempo?: number; inMusicRoom: boolean }
    | undefined,
  firedStingers: [] as StingerKind[],
  inMusicRoom: false,
  songs: { made: 0, gone: 0 },
  isBroken: false,
}))

vi.mock('@heygrady/solid-tone/components', () => ({
  Destination: (props: { children: JSX.Element }) => <>{props.children}</>,
}))
vi.mock('@heygrady/solid-tone/primitives', () => ({ useUpstream: () => null }))
vi.mock('../../src/components/hexagonoids/menu/GameScreenProvider', () => {
  const [paused, setPaused] = createSignal(false)
  const [screen, setScreen] = createSignal<{
    phase: Phase
    sub: SubScreen | null
  }>({ phase: 'title', sub: null })
  mocks.setPaused = setPaused
  mocks.setScreen = setScreen
  return {
    useGameScreen: () => ({
      paused,
      screen,
    }),
  }
})
vi.mock('../../src/components/hexagonoids/menu/SettingsProvider', () => {
  const [music, setMusicOn] = createSignal(true)
  mocks.setMusicOn = setMusicOn
  return {
    useSettings: () => ({
      settings: () => ({ music: music(), musicVolume: 8 }),
    }),
  }
})
vi.mock('../../src/components/hexagonoids/music/useMoods', () => {
  const [cue, setCue] = createSignal<MusicCue>('cruise')
  const [worldId, setWorldId] = createSignal<WorldId>('home')
  mocks.setCue = setCue
  mocks.setWorldId = setWorldId
  return {
    useMusicDirector: () => ({
      moods: () => ({ energy: 0.5, brightness: 0.62, space: 0.52 }),
      cue,
      track: () => ({
        station: 'synthwave-fm',
        sheet: 'nightdrive-1',
        style: 'nightdrive',
        seedSalt: planetSeedSalt('home'),
        tempoBars: 8,
      }),
      transitionStyle: () => 'riser-drop' as const,
      worldId,
      seed: 42,
    }),
  }
})
vi.mock('../../src/components/hexagonoids/music/MusicRoom', () => ({
  MusicRoom: (props: { paused: boolean; children: JSX.Element }) => {
    mocks.room = props
    mocks.inMusicRoom = true
    const out = <>{props.children}</>
    mocks.inMusicRoom = false
    return out
  },
}))
vi.mock('../../src/components/hexagonoids/music/Song', () => ({
  default: (props: {
    playing: boolean
    transitionStyle?: string | undefined
  }) => {
    if (mocks.isBroken) throw new Error('No synthesizer')
    mocks.song = props
    mocks.songs.made++
    onCleanup(() => mocks.songs.gone++)
    return null
  },
}))
vi.mock('@heygrady/tone-session/stingers', () => ({
  StingerPlayer: (props: {
    beatQuantize?: boolean
    tempo?: number
    trigger?: { readonly kind: StingerKind; readonly id: number }
  }) => {
    mocks.stinger = untrack(() => ({
      beatQuantize: props.beatQuantize,
      tempo: props.tempo,
      inMusicRoom: mocks.inMusicRoom,
    }))
    let lastId = 0
    createEffect(
      () => props.trigger,
      (trigger) => {
        if (trigger !== undefined && trigger.id !== lastId) {
          lastId = trigger.id
          mocks.firedStingers.push(trigger.kind)
        }
      }
    )
    return null
  },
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
  mocks.setScreen({ phase: 'title', sub: null })
  mocks.setCue('cruise')
  mocks.setWorldId('home')
  mocks.isBroken = false
  mocks.song = undefined
  mocks.stinger = undefined
  mocks.firedStingers = []
  mocks.inMusicRoom = false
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

it('mounts StingerPlayer inside MusicRoom with beatQuantize and tempo, and forwards transitionStyle', async () => {
  renderMusic()
  const activeSong = await song()
  expect(activeSong.transitionStyle).toBe('riser-drop')
  expect(mocks.stinger).toBeDefined()
  expect(mocks.stinger?.beatQuantize).toBe(true)
  expect(mocks.stinger?.tempo).toBe(120)
  expect(mocks.stinger?.inMusicRoom).toBe(true)
  // Zero stinger spam on initial load
  expect(mocks.firedStingers).toEqual([])
})

it('fires stingers on round start, tension/peak danger, death, and victory without overloading pickup on planet warp', async () => {
  renderMusic()
  await song()
  expect(mocks.firedStingers).toEqual([])

  // Round start -> levelUp
  mocks.setScreen({ phase: 'playing', sub: null })
  flush()
  expect(mocks.firedStingers).toEqual(['levelUp'])

  // Entering tension -> danger; escalating tension -> peak does NOT double-fire danger
  mocks.setCue('tension')
  flush()
  mocks.setCue('peak')
  flush()
  expect(mocks.firedStingers).toEqual(['levelUp', 'danger'])

  // Planet warp uses dedicated world-warp sound (does NOT overload pickup stinger)
  mocks.setWorldId('cinder')
  flush()
  expect(mocks.firedStingers).toEqual(['levelUp', 'danger'])

  // Game over -> death
  mocks.setScreen({ phase: 'over', sub: null })
  flush()
  expect(mocks.firedStingers).toEqual(['levelUp', 'danger', 'death'])

  // High-score initials -> victory
  mocks.setScreen({ phase: 'over', sub: 'initials' })
  flush()
  expect(mocks.firedStingers).toEqual(['levelUp', 'danger', 'death', 'victory'])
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
