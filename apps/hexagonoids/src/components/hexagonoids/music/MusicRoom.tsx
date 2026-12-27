import {
  createAudioEffect,
  createAudioNode,
} from '@heygrady/solid-tone/primitives'
import type { ParentComponent } from 'solid-js'
import type { ToneAudioNode } from 'tone'

import { MusicRoomNode } from './MusicRoomNode'

export interface MusicRoomProps {
  /** What all sounds of the game go through. The music makes room for what is heard there. */
  sounds: ToneAudioNode | null
  /** Quieter and duller, as from the room next door. */
  paused: boolean
}

export const MusicRoom: ParentComponent<MusicRoomProps> = (props) => {
  const { instance, Provider } = createAudioNode(
    {},
    { factory: () => new MusicRoomNode() }
  )
  createAudioEffect(
    () => props.sounds,
    (sounds) => {
      if (sounds !== null) return instance.listenTo(sounds)
    }
  )
  createAudioEffect(
    () => props.paused,
    (paused) => instance.setPaused(paused)
  )

  return <Provider>{props.children}</Provider>
}
