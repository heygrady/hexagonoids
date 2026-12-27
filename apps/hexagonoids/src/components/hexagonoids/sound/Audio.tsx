import { Gain } from '@heygrady/solid-tone/components'
import { type Component, Show } from 'solid-js'

import { useFeatureFlags } from '../FeatureFlagsProvider'
import { soundVolumeGain } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { GameMusic } from '../music/GameMusic'
import Sounds from './Sounds'

/** What the first key press loads. */
const Audio: Component = () => {
  const features = useFeatureFlags()
  const { settings } = useSettings()
  return (
    <>
      <Gain gain={soundVolumeGain(settings().soundVolume)}>
        <Sounds />
      </Gain>
      <Show when={features().music}>
        <GameMusic />
      </Show>
    </>
  )
}

export default Audio
