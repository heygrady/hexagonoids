import type { DjController, MusicCue } from '@heygrady/tone-session'
import type { Moods as SongMoods } from '@heygrady/tone-song'
import { render } from '@solidjs/web'
import { createSignal, flush, untrack } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  prepareWasm: vi.fn<() => Promise<unknown>>(),
  skipNext: vi.fn(),
  latestProps: undefined as
    | {
        station: string
        seed: number | string | undefined
        variableTrackLength: boolean | undefined
        playing: boolean
        cue: MusicCue | undefined
        moods: Partial<SongMoods> | undefined
        synthFactory: unknown
      }
    | undefined,
}))

vi.mock('@heygrady/tone-rack-wasm', () => ({
  prepareWasmSynthEngine: () => mocks.prepareWasm(),
}))
vi.mock('@heygrady/tone-rack-wasm/wasm/tone_synth.wasm?url', () => ({
  default: '/mock/tone_synth.wasm',
}))
vi.mock(
  '../../src/components/hexagonoids/music/tone-synth.worklet.ts?worker&url',
  () => ({
    default: '/mock/tone-synth.worklet.js',
  })
)
vi.mock('@heygrady/tone-session', () => ({
  DjSoundtrack: (props: {
    station: string
    seed?: number | string
    variableTrackLength?: boolean
    playing?: boolean
    cue?: MusicCue
    moods?: Partial<SongMoods>
    synthFactory?: unknown
    onController?: (ctrl: DjController) => void
  }) => {
    untrack(() =>
      props.onController?.({
        skipNext: mocks.skipNext,
      } as unknown as DjController)
    )
    mocks.latestProps = {
      get station() {
        return props.station
      },
      get seed() {
        return props.seed
      },
      get variableTrackLength() {
        return props.variableTrackLength
      },
      get playing() {
        return props.playing ?? false
      },
      get cue() {
        return props.cue
      },
      get moods() {
        return props.moods
      },
      get synthFactory() {
        return props.synthFactory
      },
    }
    return null
  },
}))

import {
  aimTrack,
  planetSeedSalt,
} from '../../src/components/hexagonoids/music/moods'
import Song from '../../src/components/hexagonoids/music/Song'

let cleanUp = () => {}
const originalAudioWorkletNode = globalThis.AudioWorkletNode

beforeEach(() => {
  mocks.prepareWasm.mockReset()
  mocks.skipNext.mockReset()
  mocks.latestProps = undefined
})

afterEach(() => {
  cleanUp()
  cleanUp = () => {}
  if (originalAudioWorkletNode === undefined) {
    Reflect.deleteProperty(globalThis, 'AudioWorkletNode')
  } else {
    globalThis.AudioWorkletNode = originalAudioWorkletNode
  }
  vi.restoreAllMocks()
})

describe('Song', () => {
  it('always layers planet brightness and space on top of semantic cue, and passes full moods when cue is undefined', () => {
    Reflect.deleteProperty(globalThis, 'AudioWorkletNode')
    const [cue, setCue] = createSignal<MusicCue | undefined>('cruise')
    const [moods, setMoods] = createSignal({
      energy: 0.7,
      brightness: 0.88,
      space: 0.28,
    })

    cleanUp = render(
      () => (
        <Song
          playing={true}
          cue={cue()}
          moods={moods()}
          track={aimTrack('playing', 'cinder')}
          seed={42}
        />
      ),
      document.body
    )
    flush()

    expect(mocks.latestProps?.cue).toBe('cruise')
    expect(mocks.latestProps?.moods).toEqual({
      brightness: 0.88,
      space: 0.28,
    })
    expect(mocks.latestProps?.seed).toBe(42 + planetSeedSalt('cinder'))
    expect(mocks.latestProps?.variableTrackLength).toBe(true)

    // Continuous glided planet atmosphere updates reactively alongside cue
    setMoods({ energy: 0.65, brightness: 0.3, space: 1 })
    flush()
    expect(mocks.latestProps?.moods).toEqual({
      brightness: 0.3,
      space: 1,
    })

    // Without a cue, full moods (including energy) are forwarded
    setCue(undefined)
    flush()
    expect(mocks.latestProps?.cue).toBeUndefined()
    expect(mocks.latestProps?.moods).toEqual({
      energy: 0.65,
      brightness: 0.3,
      space: 1,
    })
  })

  it('holds playback while WASM synth is loading to prevent Web Audio boot flash, then starts directly in WASM', async () => {
    globalThis.AudioWorkletNode =
      function MockAudioWorkletNode() {} as unknown as typeof AudioWorkletNode

    let resolveFactory!: (value: unknown) => void
    mocks.prepareWasm.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFactory = resolve
        })
    )

    cleanUp = render(
      () => (
        <Song
          playing={true}
          cue="cruise"
          moods={{ energy: 0.5, brightness: 0.62, space: 0.52 }}
          track={aimTrack('playing', 'home')}
          seed={100}
        />
      ),
      document.body
    )
    flush()

    // While WASM is loading, DjSoundtrack is held at playing=false
    expect(mocks.prepareWasm).toHaveBeenCalledTimes(1)
    expect(mocks.latestProps?.playing).toBe(false)
    expect(mocks.latestProps?.synthFactory).toBeUndefined()

    // Once WASM resolves, playing turns true with the WASM factory attached
    const fakeFactory = () => ({})
    resolveFactory(fakeFactory)
    await vi.waitFor(() => {
      flush()
      expect(mocks.latestProps?.playing).toBe(true)
      expect(mocks.latestProps?.synthFactory).toBe(fakeFactory)
    })
  })

  it('falls back cleanly to Web Audio playback when WASM boot rejects', async () => {
    globalThis.AudioWorkletNode =
      function MockAudioWorkletNode() {} as unknown as typeof AudioWorkletNode
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    mocks.prepareWasm.mockRejectedValue(new Error('wasm blocked'))

    cleanUp = render(
      () => (
        <Song
          playing={true}
          cue="cruise"
          moods={{ energy: 0.5, brightness: 0.62, space: 0.52 }}
          track={aimTrack('playing', 'home')}
          seed={100}
        />
      ),
      document.body
    )
    flush()

    await vi.waitFor(() => {
      flush()
      expect(mocks.latestProps?.playing).toBe(true)
      expect(mocks.latestProps?.synthFactory).toBeUndefined()
    })
    expect(warn).toHaveBeenCalled()
  })

  it('triggers DJ deck handoff when switching between worlds sharing a station without double-skipping station changes', () => {
    Reflect.deleteProperty(globalThis, 'AudioWorkletNode')
    const [track, setTrack] = createSignal(aimTrack('playing', 'pale'))

    cleanUp = render(
      () => (
        <Song
          playing={true}
          cue="cruise"
          moods={{ energy: 0.5, brightness: 0.5, space: 0.84 }}
          track={track()}
          seed={100}
        />
      ),
      document.body
    )
    flush()
    expect(mocks.skipNext).not.toHaveBeenCalled()

    // pale -> amber shares 'nightdrive-radio' but has a distinct seedSalt -> skipNext fires
    setTrack(aimTrack('playing', 'amber', { prevContext: 'playing' }))
    flush()
    expect(mocks.skipNext).toHaveBeenCalledTimes(1)

    // amber -> brim changes station ('nightdrive-radio' -> 'forge-dark') -> DjSoundtrack handles it, no extra skipNext
    setTrack(aimTrack('playing', 'brim', { prevContext: 'playing' }))
    flush()
    expect(mocks.skipNext).toHaveBeenCalledTimes(1)
  })
})
