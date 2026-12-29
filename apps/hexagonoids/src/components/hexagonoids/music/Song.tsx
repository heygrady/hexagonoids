import { createHealthLogger } from '@heygrady/tone-core'
import {
  prepareWasmSynthEngine,
  type WasmSynthFactory,
} from '@heygrady/tone-rack-wasm'
import wasmUrl from '@heygrady/tone-rack-wasm/wasm/tone_synth.wasm?url'
import {
  type DjController,
  DjSoundtrack,
  type MusicCue,
} from '@heygrady/tone-session'
import type { DjTransitionStyle } from '@heygrady/tone-song'
import { type Component, createEffect, createSignal, untrack } from 'solid-js'
import workletUrl from './tone-synth.worklet.ts?worker&url'

import {
  GLIDE_TEMPO_BARS,
  type Moods,
  planetSeedSalt,
  stationForTrack,
  type TrackChoice,
} from './moods'

export type WasmBootStatus = 'idle' | 'loading' | 'ready' | 'unavailable'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
  moods: Moods
  /** Semantic Music Director cue (menus calm, pauses breather, gameplay cruise/build/tension/peak). */
  cue?: MusicCue
  /** Active station, sheet, style preset, seed salt, and tempo glide for `<DjSoundtrack>`. */
  track?: TrackChoice
  /** Optional DJ transition choreography override across game context switches. */
  transitionStyle?: DjTransitionStyle | undefined
  /** Optional session seed (defaults to `performance.timeOrigin`). */
  seed?: number
  /** Volume in dB (0 dB default; -Infinity mutes). */
  volume?: number
  /** Notifies the host whenever the active generative song's key changes. */
  onKeyChange?: (key: string) => void
  /** Notifies the host whenever the active DJ track's tempo (BPM) updates. */
  onTempoChange?: (tempo: number) => void
}

const DEFAULT_TRACK: TrackChoice = {
  station: 'synthwave-fm',
  sheet: 'nightdrive-1',
  style: 'nightdrive',
  seedSalt: planetSeedSalt('home'),
  tempoBars: GLIDE_TEMPO_BARS,
}

const BARS_PER_TRACK = 48

const healthLogger = createHealthLogger({
  prefix: '[audio-monitor]',
  globalKey: '__hexagonoidsAudioHealth',
  maxEvents: 50,
})

const canBootWasm = (): boolean =>
  typeof window !== 'undefined' && typeof AudioWorkletNode !== 'undefined'

/**
 * Live infinite evolving soundtrack powered by `<DjSoundtrack>`.
 * Each menu and planet maps to a synthwave DJ station with a 6-step Journey Arc,
 * Camelot harmonic key transitions, deterministic per-planet seed salt, continuous
 * planet `AIRS` (`brightness`, `space`) layered over semantic `cue` energy/density/tension,
 * and zero-flash WASM synth boot.
 */
const Song: Component<SongProps> = (props) => {
  const initialTrack = untrack(() => props.track ?? DEFAULT_TRACK)
  const initialSeed = untrack(
    () =>
      (props.seed ?? Math.floor(performance.timeOrigin)) + initialTrack.seedSalt
  )

  const [synthFactory, setSynthFactory] = createSignal<
    WasmSynthFactory | undefined
  >(undefined)
  const initialWasmStatus: WasmBootStatus = !canBootWasm()
    ? 'unavailable'
    : untrack(() => props.playing)
      ? 'loading'
      : 'idle'
  const [wasmStatus, setWasmStatus] =
    createSignal<WasmBootStatus>(initialWasmStatus)
  let wasmBootPromise: Promise<void> | undefined
  let djController: DjController | undefined

  const ensureWasmEngine = () => {
    if (
      untrack(synthFactory) !== undefined ||
      untrack(wasmStatus) === 'unavailable' ||
      wasmBootPromise !== undefined
    ) {
      return
    }
    if (!canBootWasm()) {
      setWasmStatus('unavailable')
      return
    }
    if (untrack(wasmStatus) !== 'loading') {
      setWasmStatus('loading')
    }
    wasmBootPromise = prepareWasmSynthEngine({ workletUrl, wasmUrl })
      .then((factory) => {
        if (factory === undefined) {
          setWasmStatus('unavailable')
          return
        }
        setSynthFactory(() => factory)
        setWasmStatus('ready')
      })
      .catch((error: unknown) => {
        console.warn('WASM synth unavailable, using Web Audio:', error)
        setWasmStatus('unavailable')
      })
      .finally(() => {
        wasmBootPromise = undefined
      })
  }

  createEffect(
    () => props.playing,
    (isPlaying) => {
      if (isPlaying) ensureWasmEngine()
    }
  )

  // When switching between two worlds or contexts that share a station (e.g.
  // map -> home, pale -> amber), advance the DJ deck so the transitionStyle
  // ('riser-drop' or 'filter-wash') fires cleanly into a fresh track.
  let prevStation = stationForTrack(initialTrack)
  let prevSeedSalt = initialTrack.seedSalt
  createEffect(
    () => {
      const active = props.track ?? DEFAULT_TRACK
      return {
        station: stationForTrack(active),
        seedSalt: active.seedSalt,
      }
    },
    ({ station, seedSalt }) => {
      const sameStation = station === prevStation
      const saltChanged = seedSalt !== prevSeedSalt
      prevStation = station
      prevSeedSalt = seedSalt
      if (sameStation && saltChanged) {
        djController?.skipNext()
      }
    }
  )

  const activeMoods = () =>
    props.cue === undefined
      ? props.moods
      : {
          brightness: props.moods.brightness,
          space: props.moods.space,
        }

  return (
    <DjSoundtrack
      station={stationForTrack(props.track ?? DEFAULT_TRACK)}
      seed={initialSeed}
      barsPerTrack={BARS_PER_TRACK}
      variableTrackLength={true}
      playing={props.playing && wasmStatus() !== 'loading'}
      fade={1.5}
      tempoBars={props.track?.tempoBars}
      transitionStyle={props.transitionStyle}
      cue={props.cue}
      moods={activeMoods()}
      volume={props.volume ?? 0}
      onController={(ctrl) => {
        djController = ctrl
      }}
      onHealthEvent={healthLogger.handleEvent}
      onKeyChange={props.onKeyChange}
      onSnapshot={(snap) => props.onTempoChange?.(snap.current.tempo)}
      synthFactory={synthFactory()}
    />
  )
}

export default Song
