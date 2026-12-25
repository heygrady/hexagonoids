import {
  Filter,
  MembraneSynth,
  NoiseSynth,
  Sound,
} from '@heygrady/solid-tone-core/components'
import type { Component } from 'solid-js'

const Shot: Component = () => (
  // A square-wave zap that drops from about 600 Hz to 75 Hz.
  <Sound id="shot" note="D2" duration={0.15} voices={3}>
    {() => (
      <MembraneSynth
        oscillator={{ type: 'square' }}
        octaves={8}
        pitchDecay={0.15}
        envelope={{ attack: 0.001, decay: 0.15, sustain: 0, release: 0.08 }}
        volume={-14}
      />
    )}
  </Sound>
)

const Thruster: Component = () => (
  <Sound id="thruster" voices={1}>
    {() => (
      <Filter type="lowpass" frequency={600} Q={1}>
        <NoiseSynth
          noise={{ type: 'pink' }}
          envelope={{ attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.3 }}
          volume={-4}
        />
      </Filter>
    )}
  </Sound>
)

interface RockBreakProps {
  id: string
  note: string
  duration: number
  boom: { octaves: number; pitchDecay: number; decay: number }
  debris: { cutoff: number; decay: number }
}

/** A falling boom under a burst of noise. */
const RockBreak: Component<RockBreakProps> = (props) => (
  <Sound id={props.id} note={props.note} duration={props.duration}>
    {() => (
      <>
        <MembraneSynth
          octaves={props.boom.octaves}
          pitchDecay={props.boom.pitchDecay}
          envelope={{
            attack: 0.001,
            decay: props.boom.decay,
            sustain: 0,
            release: 0.3,
          }}
          volume={-11}
        />
        <Filter type="lowpass" frequency={props.debris.cutoff}>
          <NoiseSynth
            noise={{ type: 'pink' }}
            envelope={{
              attack: 0.001,
              decay: props.debris.decay,
              sustain: 0,
              release: 0.2,
            }}
            volume={-9}
          />
        </Filter>
      </>
    )}
  </Sound>
)

const ShipDestroyed: Component = () => (
  // A long fall in pitch, as if everything is sucked in, with a blast on top.
  <Sound id="ship-destroyed" note="C1" duration={1} voices={2}>
    {() => (
      <>
        <MembraneSynth
          octaves={6}
          pitchDecay={0.5}
          envelope={{ attack: 0.001, decay: 1.5, sustain: 0, release: 0.5 }}
          volume={-7}
        />
        <NoiseSynth
          noise={{ type: 'white' }}
          envelope={{ attack: 0.001, decay: 0.8, sustain: 0, release: 0.3 }}
          volume={-19}
        />
      </>
    )}
  </Sound>
)

/** Every sound in the game. Bigger rocks boom lower and longer. */
const Sounds: Component = () => (
  <>
    <Shot />
    <Thruster />
    <RockBreak
      id="rock-break-large"
      note="A0"
      duration={0.5}
      boom={{ octaves: 6, pitchDecay: 0.4, decay: 1.5 }}
      debris={{ cutoff: 1200, decay: 0.8 }}
    />
    <RockBreak
      id="rock-break-medium"
      note="C1"
      duration={0.35}
      boom={{ octaves: 4, pitchDecay: 0.25, decay: 1 }}
      debris={{ cutoff: 2400, decay: 0.5 }}
    />
    <RockBreak
      id="rock-break-small"
      note="E1"
      duration={0.2}
      boom={{ octaves: 4, pitchDecay: 0.1, decay: 0.5 }}
      debris={{ cutoff: 4800, decay: 0.3 }}
    />
    <ShipDestroyed />
  </>
)

export default Sounds
