import { createAudioNode } from '@heygrady/solid-tone/primitives'
import { safeRamp } from '@heygrady/tone-core/nodes'
import { GameMixBus } from '@heygrady/tone-mixer'
import type { JSX } from '@solidjs/web'
import type { ParentComponent } from 'solid-js'
import * as Tone from 'tone'
import type { ToneAudioNode } from 'tone'

const FADE_IN_SECONDS = 2
const PAUSE_CUTOFF_HZ = 600
const PAUSE_ATTENUATION_DB = -8
const PAUSE_GLIDE_SECONDS = 1.2
const DUCK_DEPTH_DB = 5
const DUCK_THRESHOLD = 0.07

export interface MusicRoomProps {
  /** What all sounds of the game go through. The music makes room for what is heard there. */
  sounds: ToneAudioNode | null
  /** Quieter and duller, as from the room next door. */
  paused: boolean
}

function FadeIn(props: { children?: JSX.Element }): JSX.Element {
  const { Provider } = createAudioNode(
    {},
    {
      factory: () => {
        const node = new Tone.Gain(0)
        safeRamp(node.gain, 1, FADE_IN_SECONDS)
        return node
      },
    }
  )
  return <Provider>{props.children}</Provider>
}

export const MusicRoom: ParentComponent<MusicRoomProps> = (props) => (
  <GameMixBus
    paused={props.paused}
    pauseCutoffHz={PAUSE_CUTOFF_HZ}
    pauseAttenuationDb={PAUSE_ATTENUATION_DB}
    pauseGlideSeconds={PAUSE_GLIDE_SECONDS}
    duckBy={props.sounds ?? undefined}
    duckDepthDb={DUCK_DEPTH_DB}
    duckThreshold={DUCK_THRESHOLD}
  >
    <FadeIn>{props.children}</FadeIn>
  </GameMixBus>
)
