import { LazyAudio } from '@heygrady/solid-tone-core'
import type { Component } from 'solid-js'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { useGameSounds } from './useGameSounds'

/** Sound for the whole game. Mount it once. */
export const GameSound: Component = () => {
  const { paused } = useGameScreen()
  const { soundOn } = useSettings()
  useGameSounds(paused)

  return (
    <LazyAudio
      load={() => import('./Sounds')}
      muted={!soundOn()}
      onError={(error) => console.warn('Playing without sound:', error)}
    />
  )
}
