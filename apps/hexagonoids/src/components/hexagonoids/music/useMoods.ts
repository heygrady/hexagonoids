import { type Accessor, createSignal, onCleanup, untrack } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { useFrame } from '../engine/FrameProvider'
import { pointUnderCamera } from '../frame/view'
import { useGameScreen } from '../menu/GameScreenProvider'
import { aimMoods, type Moods, moveMoods } from './moods'

/** Seconds from one look at the game to the next. */
const LOOK_EVERY = 1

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
