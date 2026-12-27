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
  type TrackChoice,
  type TrackContext,
} from './moods'

/** Seconds from one look at the game to the next. */
const LOOK_EVERY = 1

function resolveTrackContext(
  phase: string,
  paused: boolean,
  mapOpen: boolean
): TrackContext {
  if (mapOpen) return 'map'
  if (paused || (phase !== 'playing' && phase !== 'tool')) return 'menu'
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

/** Which sheet and style should play for the current screen, world, and crowd. */
export function useTrack(): Accessor<TrackChoice> {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()

  const pick = () => {
    const context = resolveTrackContext(
      screen().phase,
      paused(),
      frame.map.isOpen
    )
    const crowd =
      context === 'playing'
        ? crowdAround(state, pointUnderCamera(frame.view))
        : 0
    return aimTrack(context, state.world.id, crowd)
  }
  const [track, setTrack] = createSignal(untrack(pick))
  const timer = setInterval(() => {
    const next = pick()
    setTrack((prev) =>
      prev.sheet === next.sheet && prev.style === next.style ? prev : next
    )
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))
  return track
}
