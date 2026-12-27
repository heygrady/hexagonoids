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

/** What the music should feel now. It follows the game slowly, and stands still in a pause. */
export function useMoods(): Accessor<Moods> {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()

  const aim = () => {
    const { phase } = screen()
    const isPlaying =
      (phase === 'playing' || phase === 'tool') && !frame.map.isOpen
    return aimMoods(state, isPlaying ? pointUnderCamera(frame.view) : undefined)
  }
  const [moods, setMoods] = createSignal(untrack(aim))
  const timer = setInterval(() => {
    if (!paused()) setMoods((now) => moveMoods(now, aim(), LOOK_EVERY))
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))
  return moods
}

/**
 * Which sheet, style, rig, and tempo glide should play for the current screen
 * and world. Never changes mid-flight due to nearby rocks or ships.
 */
export function useTrack(): Accessor<TrackChoice> {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()

  let prevContext: TrackContext | undefined

  const pick = () => {
    const { phase, sub } = screen()
    const context = resolveTrackContext(phase, sub, paused(), frame.map.isOpen)
    const next = aimTrack(context, state.world.id, { prevContext })
    prevContext = context
    return next
  }
  const [track, setTrack] = createSignal(untrack(pick))
  const timer = setInterval(() => {
    const next = pick()
    setTrack((prev) =>
      prev.sheet === next.sheet &&
      prev.style === next.style &&
      prev.rig === next.rig
        ? prev
        : next
    )
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))
  return track
}

/**
 * Semantic music cue derived from gameplay state and nearby crowd.
 * Complements the slower `moods.energy` envelope on `<Soundtrack>`.
 */
export function useCue(): Accessor<MusicCue> {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()

  const pick = (): MusicCue => {
    const { phase } = screen()
    const isPlaying =
      (phase === 'playing' || phase === 'tool') && !frame.map.isOpen
    const crowd = isPlaying
      ? crowdAround(state, pointUnderCamera(frame.view))
      : 0
    return aimCue(isPlaying, paused(), crowd)
  }
  const [cue, setCue] = createSignal(untrack(pick))
  const timer = setInterval(() => {
    const next = pick()
    setCue((prev) => (prev === next ? prev : next))
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))
  return cue
}
