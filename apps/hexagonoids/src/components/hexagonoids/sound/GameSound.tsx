import { type Component, createEffect } from 'solid-js'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { mute } from './gameAudio'
import { useGameSounds } from './useGameSounds'

/** Sound for the whole game. Mount it once. */
export const GameSound: Component = () => {
  const { paused } = useGameScreen()
  const { soundOn } = useSettings()
  useGameSounds(paused)
  createEffect(
    () => !soundOn(),
    (muted) => mute(muted)
  )

  return null
}
