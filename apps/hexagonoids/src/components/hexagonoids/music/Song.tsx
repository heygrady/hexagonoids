import { FatOscillator, Filter, Gain } from '@heygrady/solid-tone/components'
import type { Component } from 'solid-js'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
}

/** A stand-in: two soft notes that go on for ever. The real one comes from the studio. */
const Song: Component<SongProps> = (props) => (
  <Gain gain={props.playing ? 0.08 : 0}>
    <Filter type="lowpass" frequency={500}>
      <FatOscillator id="low" type="sawtooth" frequency={110} autoStart />
      <FatOscillator id="high" type="sawtooth" frequency={164.81} autoStart />
    </Filter>
  </Gain>
)

export default Song
