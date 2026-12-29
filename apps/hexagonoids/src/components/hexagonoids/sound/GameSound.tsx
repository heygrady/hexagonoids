import { LazyAudio } from '@heygrady/solid-tone'
import type { Component } from 'solid-js'

import { useFeatureFlags } from '../FeatureFlagsProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { useGameSounds } from './useGameSounds'

/** All that is heard: the sounds of the game, and the music behind them. Mount it once. */
export const GameSound: Component = () => {
  const { paused, screen } = useGameScreen()
  const { settings } = useSettings()
  const features = useFeatureFlags()
  useGameSounds(paused, () => settings().sound && screen().phase !== 'title')

  return (
    <LazyAudio
      load={() => import('./Audio')}
      muted={
        !(settings().sound && settings().soundVolume > 0) &&
        !(features().music && settings().music && settings().musicVolume > 0)
      }
      onError={(error) => console.warn('Playing without sound:', error)}
    />
  )
}
