import { LazyAudio } from '@heygrady/solid-tone-core'
import { type Component, createSignal, onCleanup } from 'solid-js'
import { useAppMode } from '../modes/AppModeProvider'
import { SoundHint } from './SoundHint'
import { createSoundPreference } from './soundPreference'
import { useGameSounds } from './useGameSounds'

/** Sound for the whole game. Mount it once, inside `UI`. */
export const GameSound: Component = () => {
  const { appMode } = useAppMode()
  const { soundOn, toggleSound } = createSoundPreference(() =>
    appMode() === 'play' ? 'play' : 'watch'
  )
  const [failed, setFailed] = createSignal(false)
  useGameSounds()

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    if (event.key.toLowerCase() === 'm') toggleSound()
  }
  window.addEventListener('keydown', onKeyDown)
  onCleanup(() => window.removeEventListener('keydown', onKeyDown))

  return (
    <>
      <SoundHint on={soundOn() && !failed()} />
      <LazyAudio
        load={() => import('./Sounds')}
        muted={!soundOn()}
        onError={(error) => {
          console.warn('Playing without sound:', error)
          setFailed(true)
        }}
      />
    </>
  )
}
