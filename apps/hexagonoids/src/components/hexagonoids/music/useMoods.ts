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
  nextCombatState,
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

/** Which sheet, style, and tempo glide should play for the current screen, world, and crowd. */
export function useTrack(): Accessor<TrackChoice> {
  const { state } = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()

  let prevContext: TrackContext | undefined
  let inCombat = false

  const pick = () => {
    const { phase, sub } = screen()
    const context = resolveTrackContext(phase, sub, paused(), frame.map.isOpen)
    const crowd =
      context === 'playing'
        ? crowdAround(state, pointUnderCamera(frame.view))
        : 0
    const next = aimTrack(context, state.world.id, crowd, {
      inCombat,
      prevContext,
    })
    inCombat = context === 'playing' ? nextCombatState(inCombat, crowd) : false
    prevContext = context
    return next
  }
  const [track, setTrack] = createSignal(untrack(pick))
  const timer = setInterval(() => {
    const next = pick()
    setTrack((prev) =>
      prev.sheet === next.sheet &&
      prev.style === next.style &&
      prev.rig === next.rig &&
      prev.tempoBars === next.tempoBars
        ? prev
        : next
    )
  }, LOOK_EVERY * 1000)
  onCleanup(() => clearInterval(timer))
  return track
}
