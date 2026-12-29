import { Gain } from '@heygrady/solid-tone/components'
import { type Component, Show } from 'solid-js'

import { useFeatureFlags } from '../FeatureFlagsProvider'
import { soundVolumeGain } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { GameMusic } from '../music/GameMusic'
import { ContinuousSounds, TransientSounds } from './Sounds'

/** What the first key press loads. */
const Audio: Component = () => {
  const features = useFeatureFlags()
  const { settings } = useSettings()
  return (
    <Gain gain={soundVolumeGain(settings().soundVolume)}>
      {/* Continuous thrusters stay outside the music-ducking sidechain. */}
      <ContinuousSounds />
      {/* Transient combat SFX share a sub-bus tapped by GameMusic's sidechain. */}
      <Gain gain={1}>
        <TransientSounds />
        <Show when={features().music}>
          <GameMusic />
        </Show>
      </Gain>
    </Gain>
  )
}

export default Audio
