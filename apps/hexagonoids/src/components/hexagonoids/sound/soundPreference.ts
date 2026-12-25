import { type Accessor, createSignal } from 'solid-js'

/** Your own game, or a game you only watch (Observe and spawn debug). */
export type SoundScope = 'play' | 'watch'

type SoundPreference = Record<SoundScope, boolean>

export const STORAGE_KEY = 'hexagonoids:sound'

const DEFAULTS: SoundPreference = { play: true, watch: false }

function load(): SoundPreference {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    const { play, watch } = saved as Partial<Record<SoundScope, unknown>>
    return {
      play: typeof play === 'boolean' ? play : DEFAULTS.play,
      watch: typeof watch === 'boolean' ? watch : DEFAULTS.watch,
    }
  } catch {
    // Storage is blocked or holds something else.
    return DEFAULTS
  }
}

/** Whether sound is on, remembered between visits. */
export function createSoundPreference(scope: Accessor<SoundScope>) {
  const [preference, setPreference] = createSignal(load())

  const soundOn = () => preference()[scope()]
  const toggleSound = () => {
    const next = { ...preference(), [scope()]: !soundOn() }
    setPreference(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Still works for this visit.
    }
  }

  return { soundOn, toggleSound }
}
