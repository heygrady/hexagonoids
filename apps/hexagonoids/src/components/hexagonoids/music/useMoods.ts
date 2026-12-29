import type { WorldId } from '@heygrady/hexagonoids-engine'
import { createMusicDirector, type MusicCue } from '@heygrady/tone-session'
import type { DjTransitionStyle } from '@heygrady/tone-song'
import { type Accessor, createSignal, onCleanup, untrack } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { useFrame } from '../engine/FrameProvider'
import { pointUnderCamera } from '../frame/view'
import { useGameScreen } from '../menu/GameScreenProvider'
import {
  aimMoods,
  aimTrack,
  crowdAround,
  type Moods,
  moveMoods,
  perilAround,
  type TrackChoice,
  type TrackContext,
  transitionStyleForContext,
} from './moods'

/** Seconds from one look at the game to the next. */
const LOOK_EVERY = 1

/**
 * Resolve the active screen/world track context. Pausing gameplay intentionally
 * preserves `'playing'` so `<MusicRoom>` muffles and `'breather'` softens the
 * current track without triggering a destructive DJ track skip on pause/resume.
 */
export function resolveTrackContext(
  phase: string,
  sub: string | null,
  mapOpen: boolean
): TrackContext {
  if (mapOpen) return 'map'
  if (
    phase === 'title' &&
    (sub === 'arena' || sub === 'campaign' || sub === 'overseer')
  ) {
    return 'setup'
  }
  if (phase !== 'playing' && phase !== 'tool') return 'menu'
  return 'playing'
}

/**
 * Resolve the music session seed, honoring an optional `?seed=<int>` URL query
 * parameter for reproducible debugging.
 */
export function resolveMusicSeed(): number {
  if (typeof window !== 'undefined') {
    const raw = new URLSearchParams(window.location.search).get('seed')
    if (raw !== null) {
      const parsed = Number(raw)
      if (Number.isFinite(parsed)) return Math.floor(parsed)
    }
  }
  return Math.floor(performance.timeOrigin)
}

export interface MusicDirectorState {
  readonly moods: Accessor<Moods>
  readonly cue: Accessor<MusicCue>
  readonly track: Accessor<TrackChoice>
  readonly transitionStyle: Accessor<DjTransitionStyle | undefined>
  readonly worldId: Accessor<WorldId>
  readonly seed: number
}

/** Map nearby crowd count onto a normalized `0..1` combat intensity for `createMusicDirector`. */
export function crowdToIntensity(crowd: number): number {
  if (crowd <= 0) return 0.35
  return Math.min(1, 0.35 + (crowd / 18) * 0.65)
}

/**
 * Single Music Director timer loop driving `moods`, semantic `cue` (via
 * `@heygrady/tone-session`'s stateful `createMusicDirector` with hysteresis,
 * tension/peril tracking, and minimum dwell), `transitionStyle`, `worldId`,
 * and world/screen `track` selection on one `setInterval`.
 */
export function useMusicDirector(): MusicDirectorState {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()
  const seed = resolveMusicSeed()

  const initialContext = untrack(() => {
    const { phase, sub } = screen()
    return resolveTrackContext(phase, sub, frame.map.isOpen)
  })
  const cueDirector = createMusicDirector({
    initialCue: initialContext === 'playing' ? 'cruise' : 'calm',
    dwellMs: 1500,
    hysteresis: 0.08,
  })

  let prevContext: TrackContext | undefined
  let prevWorldId: WorldId | undefined

  const sampleMoods = () => {
    const { phase } = screen()
    const isPlaying =
      (phase === 'playing' || phase === 'tool') && !frame.map.isOpen
    return aimMoods(state, isPlaying ? pointUnderCamera(frame.view) : undefined)
  }

  const sampleCue = (): MusicCue => {
    if (paused()) return cueDirector.request('breather', { force: true })
    const { phase } = screen()
    const isPlaying =
      (phase === 'playing' || phase === 'tool') && !frame.map.isOpen
    if (!isPlaying) return cueDirector.request('calm', { force: true })
    const place = pointUnderCamera(frame.view)
    const crowd = crowdAround(state, place)
    const peril = perilAround(state, place)
    return cueDirector.update(crowdToIntensity(crowd), peril)
  }

  const sampleTrack = (): {
    readonly track: TrackChoice
    readonly transitionStyle: DjTransitionStyle | undefined
    readonly worldId: WorldId
  } => {
    const { phase, sub } = screen()
    const context = resolveTrackContext(phase, sub, frame.map.isOpen)
    const worldId = state.world.id
    const worldChanged = prevWorldId !== undefined && prevWorldId !== worldId
    const transitionStyle = transitionStyleForContext(
      prevContext,
      context,
      worldChanged
    )
    const track = aimTrack(context, worldId, { prevContext })
    prevContext = context
    prevWorldId = worldId
    return { track, transitionStyle, worldId }
  }

  const initialSample = untrack(sampleTrack)
  const [moods, setMoods] = createSignal(untrack(sampleMoods))
  const [cue, setCue] = createSignal(untrack(sampleCue))
  const [track, setTrack] = createSignal(initialSample.track)
  const [transitionStyle, setTransitionStyle] = createSignal<
    DjTransitionStyle | undefined
  >(initialSample.transitionStyle)
  const [worldId, setWorldId] = createSignal<WorldId>(initialSample.worldId)

  const timer = setInterval(() => {
    const isPaused = paused()
    if (!isPaused) {
      setMoods((now) => moveMoods(now, sampleMoods(), LOOK_EVERY))
    }
    const nextCue = sampleCue()
    setCue((prev) => (prev === nextCue ? prev : nextCue))
    const nextSample = sampleTrack()
    setWorldId((prev) =>
      prev === nextSample.worldId ? prev : nextSample.worldId
    )
    if (nextSample.transitionStyle !== undefined) {
      setTransitionStyle(nextSample.transitionStyle)
    }
    setTrack((prev) =>
      prev.station === nextSample.track.station &&
      prev.sheet === nextSample.track.sheet &&
      prev.style === nextSample.track.style &&
      prev.seedSalt === nextSample.track.seedSalt &&
      prev.tempoBars === nextSample.track.tempoBars
        ? prev
        : nextSample.track
    )
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))

  return { moods, cue, track, transitionStyle, worldId, seed }
}
