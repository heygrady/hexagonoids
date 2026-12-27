import { type Component, Show } from 'solid-js'

import { useFeatureFlags } from '../FeatureFlagsProvider'
import { GameMusic } from '../music/GameMusic'
import Sounds from './Sounds'

/** What the first key press loads. */
const Audio: Component = () => {
  const features = useFeatureFlags()
  return (
    <>
      <Sounds />
      <Show when={features().music}>
        <GameMusic />
      </Show>
    </>
  )
}

export default Audio
