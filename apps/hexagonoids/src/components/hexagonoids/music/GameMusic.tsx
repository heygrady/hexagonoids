import { Destination } from '@heygrady/solid-tone/components'
import { useUpstream } from '@heygrady/solid-tone/primitives'
import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  Errored,
  lazy,
  Loading,
  onCleanup,
  Show,
} from 'solid-js'

import { useGameScreen } from '../menu/GameScreenProvider'
import { musicVolumeDb } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { MusicRoom } from './MusicRoom'
import { useMoods, useCue, useTrack } from './useMoods'

const Song = lazy(() => import('./Song'))
const Stingers = lazy(() => import('./StingerPlayer'))

/** Whether the tab is in front. */
function createTabInFront() {
  const [isInFront, setInFront] = createSignal(!document.hidden)
  const look = () => setInFront(!document.hidden)
  document.addEventListener('visibilitychange', look)
  onCleanup(() => document.removeEventListener('visibilitychange', look))
  return isInFront
}

/**
 * One piece of music behind the menus and all games. It loads when it is wanted for the first time, and from then on it only stops
 * and goes on. So a new round or a new game changes nothing about it.
 *
 * It has a way of its own to the speakers. The sounds of the game go through a limiter, which would push them down whenever
 * music goes through it as well.
 */
export const GameMusic: Component = () => {
  const { paused } = useGameScreen()
  const { settings } = useSettings()
  const moods = useMoods()
  const cue = useCue()
  const track = useTrack()
  const isInFront = createTabInFront()
  const isPlaying = () =>
    settings().music && settings().musicVolume > 0 && isInFront()
  const isLoaded = createMemo((before?: boolean) => before || isPlaying())
  const sounds = useUpstream()
  const [activeKey, setActiveKey] = createSignal('A minor')

  return (
    <Errored fallback={(error) => <Failed error={error()} />}>
      <Show when={isLoaded()}>
        <Destination>
          <MusicRoom sounds={sounds} paused={paused()}>
            <Loading>
              <Song
                playing={isPlaying()}
                moods={moods()}
                cue={cue()}
                track={track()}
                volume={musicVolumeDb(settings().musicVolume)}
                onKeyChange={setActiveKey}
              />
              <Stingers
                playing={isPlaying()}
                activeKey={activeKey()}
                volume={musicVolumeDb(settings().musicVolume)}
              />
            </Loading>
          </MusicRoom>
        </Destination>
      </Show>
    </Errored>
  )
}

/** The sounds of the game go on without it. */
const Failed: Component<{ error: unknown }> = (props) => {
  createEffect(
    () => props.error,
    (error) => console.warn('Playing without music:', error)
  )
  return null
}
