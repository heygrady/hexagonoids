import type { MusicCue } from '@heygrady/tone-session'
import { type Accessor, createSignal, onCleanup, untrack } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { useFrame } from '../engine/FrameProvider'
import { pointUnderCamera } from '../frame/view'
import { useGameScreen } from '../menu/GameScreenProvider'
import {
  aimCue,
  aimMoods,
  aimTrack,
  crowdAround,
  type Moods,
  moveMoods,
  type TrackChoice,
  type TrackContext,
} from './moods'

/** Seconds from one look at the game to the next. */
const LOOK_EVERY = 1

function resolveTrackContext(
  phase: string,
  sub: string | null,
  paused: boolean,
  mapOpen: boolean
): TrackContext {
  if (mapOpen) return 'map'
  if (paused) return 'menu'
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
  readonly seed: number
}

/**
 * Single Music Director timer loop driving `moods`, semantic `cue`, and
 * world/screen `track` selection on one `setInterval` instead of three.
 */
export function useMusicDirector(): MusicDirectorState {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()
  const seed = resolveMusicSeed()

  let prevContext: TrackContext | undefined
  let prevCue: MusicCue | undefined

  const sampleMoods = () => {
    const { phase } = screen()
    const isPlaying =
      (phase === 'playing' || phase === 'tool') && !frame.map.isOpen
    return aimMoods(state, isPlaying ? pointUnderCamera(frame.view) : undefined)
  }

  const sampleCue = (): MusicCue => {
    const { phase } = screen()
    const isPlaying =
      (phase === 'playing' || phase === 'tool') && !frame.map.isOpen
    const crowd = isPlaying
      ? crowdAround(state, pointUnderCamera(frame.view))
      : 0
    const next = aimCue(isPlaying, paused(), crowd, prevCue)
    prevCue = next
    return next
  }

  const sampleTrack = (): TrackChoice => {
    const { phase, sub } = screen()
    const context = resolveTrackContext(phase, sub, paused(), frame.map.isOpen)
    const next = aimTrack(context, state.world.id, { prevContext })
    prevContext = context
    return next
  }

  const [moods, setMoods] = createSignal(untrack(sampleMoods))
  const [cue, setCue] = createSignal(untrack(sampleCue))
  const [track, setTrack] = createSignal(untrack(sampleTrack))

  const timer = setInterval(() => {
    const isPaused = paused()
    if (!isPaused) {
      setMoods((now) => moveMoods(now, sampleMoods(), LOOK_EVERY))
    }
    const nextCue = sampleCue()
    setCue((prev) => (prev === nextCue ? prev : nextCue))
    const nextTrack = sampleTrack()
    setTrack((prev) =>
      prev.sheet === nextTrack.sheet &&
      prev.style === nextTrack.style &&
      prev.rig === nextTrack.rig
        ? prev
        : nextTrack
    )
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))

  return { moods, cue, track, seed }
}
