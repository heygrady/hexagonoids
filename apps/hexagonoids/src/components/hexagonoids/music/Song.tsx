import {
  prepareWasmSynthEngine,
  type WasmSynthFactory,
} from '@heygrady/tone-rack-wasm'
import wasmUrl from '@heygrady/tone-rack-wasm/wasm/tone_synth.wasm?url'
import type { MusicCue, Rig } from '@heygrady/tone-session'
import {
  createDj,
  type DjRigId,
  type DjStationId,
} from '@heygrady/tone-session/dj'
import {
  dreamwave,
  grid,
  nightdrive,
  outrun,
  tron,
} from '@heygrady/tone-session/rigs'
import {
  Soundtrack,
  type SoundtrackProps,
  type SoundtrackStatus,
} from '@heygrady/tone-session/soundtrack'
import { nightdrivePack } from '@heygrady/tone-song/packs'
import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  untrack,
} from 'solid-js'

import {
  GLIDE_TEMPO_BARS,
  type Moods,
  stationForTrack,
  type TrackChoice,
} from './moods'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
  moods: Moods
  /** Semantic Music Director cue (menus calm, pauses breather, gameplay cruise/build/peak). */
  cue?: MusicCue
  /** Active sheet, style preset, and tempo glide for `<Soundtrack>`. */
  track?: TrackChoice
  /** Optional session seed (defaults to `performance.timeOrigin`). */
  seed?: number
  /** Volume in dB (0 dB default; -Infinity mutes). */
  volume?: number
  /** Notifies the host whenever the active generative song's key changes. */
  onKeyChange?: (key: string) => void
}

const DEFAULT_TRACK: TrackChoice = {
  sheet: 'nightdrive-1',
  style: 'nightdrive',
  rig: 'nightdrive',
  tempoBars: GLIDE_TEMPO_BARS,
}

const BARS_PER_TRACK = 48

type AudioHealthHandler = NonNullable<SoundtrackProps['onHealthEvent']>

const MAX_HEALTH_LOG = 50

const handleHealthEvent: AudioHealthHandler = (event) => {
  if (typeof window !== 'undefined') {
    const win = window as Window & {
      __hexagonoidsAudioHealth?: unknown[]
    }
    const log = win.__hexagonoidsAudioHealth ?? []
    log.unshift(event)
    if (log.length > MAX_HEALTH_LOG) log.length = MAX_HEALTH_LOG
    win.__hexagonoidsAudioHealth = log
  }
  if (
    event.kind === 'nan-poison' ||
    event.kind === 'silent-dropout' ||
    event.kind === 'clock-frozen' ||
    event.kind === 'audio-error'
  ) {
    console.error('[audio-monitor]', event.kind, event)
  } else if (event.kind !== 'recovered') {
    console.warn('[audio-monitor]', event.kind, event)
  }
}

const RIG_BY_ID: Readonly<Record<DjRigId, Rig>> = {
  nightdrive,
  tron,
  dreamwave,
  grid,
  outrun,
}

/**
 * Live infinite evolving soundtrack powered by `@heygrady/tone-session/dj`.
 * Each menu and planet maps to a DJ station with a 6-step Journey Arc,
 * Camelot harmonic key transitions, varied studio rigs, and DJ transitions
 * (`riser-drop`, `bass-swap`, `filter-wash`, `ambient-bridge`).
 */
const Song: Component<SongProps> = (props) => {
  const initialStation = untrack(() =>
    stationForTrack(props.track ?? DEFAULT_TRACK)
  )
  const initialSeed = untrack(
    () => props.seed ?? Math.floor(performance.timeOrigin)
  )

  const dj = createDj({
    station: initialStation,
    seed: initialSeed,
    barsPerTrack: BARS_PER_TRACK,
  })
  const [djSnap, setDjSnap] = createSignal(dj.snapshot())
  const [playingRigId, setPlayingRigId] = createSignal<DjRigId>(
    dj.snapshot().current.rigId
  )
  const [synthFactory, setSynthFactory] = createSignal<
    WasmSynthFactory | undefined
  >(undefined)
  let wasmBooted = false
  let activeStation: DjStationId = initialStation
  let lastHandledBar = -1

  createEffect(
    () => props.playing,
    (isPlaying) => {
      if (!isPlaying || wasmBooted) return
      if (
        typeof window === 'undefined' ||
        typeof AudioWorkletNode === 'undefined'
      ) {
        return
      }
      wasmBooted = true
      const workletUrl = new URL('./tone-synth.worklet.ts', import.meta.url)
      void prepareWasmSynthEngine({ workletUrl, wasmUrl })
        .then((factory) => {
          if (factory !== undefined) setSynthFactory(() => factory)
        })
        .catch((error: unknown) => {
          console.warn('WASM synth unavailable, using Web Audio:', error)
        })
    }
  )

  createEffect(
    () => stationForTrack(props.track ?? DEFAULT_TRACK),
    (nextStation) => {
      if (nextStation === activeStation) return
      activeStation = nextStation
      dj.setStation(nextStation)
      setDjSnap(dj.skipNext())
    }
  )

  const activeRig = createMemo<Rig>(
    () => RIG_BY_ID[playingRigId()] ?? nightdrive
  )
  const playlist = createMemo(() => [
    djSnap().current.sheet,
    djSnap().next.sheet,
  ])

  const handleStatus = (status: SoundtrackStatus) => {
    const snap = untrack(djSnap)
    if (status.activeSheet === snap.current.sheet.name) {
      setPlayingRigId((prev) =>
        prev === snap.current.rigId ? prev : snap.current.rigId
      )
    }
    if (status.bar === lastHandledBar) return
    lastHandledBar = status.bar
    if (dj.onBar(status.bar)) {
      setDjSnap(dj.snapshot())
    }
  }

  return (
    <Soundtrack
      rig={activeRig()}
      pack={nightdrivePack}
      sheets={playlist()}
      targetSheet={djSnap().current.sheet}
      transitionStyle={djSnap().current.transitionStyle}
      seed={djSnap().current.seed}
      playing={props.playing}
      fade={1.5}
      tempoBars={props.track?.tempoBars}
      cue={props.cue}
      moods={props.moods}
      volume={props.volume ?? 0}
      onStatus={handleStatus}
      onHealthEvent={handleHealthEvent}
      onKeyChange={props.onKeyChange}
      synthFactory={synthFactory()}
    />
  )
}

export default Song
