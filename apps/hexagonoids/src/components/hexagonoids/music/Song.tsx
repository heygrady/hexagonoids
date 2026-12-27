import { FatOscillator, Filter, Gain } from '@heygrady/solid-tone/components'
import type { Component } from 'solid-js'

import type { Moods } from './moods'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
  moods: Moods
}

/** A stand-in: two soft notes that go on for ever. The real one comes from the studio. */
const Song: Component<SongProps> = (props) => (
  <Gain gain={props.playing ? 0.08 : 0}>
    <Filter type="lowpass" frequency={200 + 600 * props.moods.energy}>
      <FatOscillator id="low" type="sawtooth" frequency={110} autoStart />
      <FatOscillator id="high" type="sawtooth" frequency={164.81} autoStart />
    </Filter>
  </Gain>
)

export default Song
