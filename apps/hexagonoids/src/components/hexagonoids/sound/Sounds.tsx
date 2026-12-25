import {
  Filter,
  MembraneSynth,
  NoiseSynth,
  Sound,
} from '@heygrady/solid-tone-core/components'
import type { Component } from 'solid-js'

/** A square wave that drops fast, like a zap. */
const Shot: Component = () => (
  <Sound id="shot" duration={0.15} voices={6}>
    {() => (
      <MembraneSynth
        fall={{ from: 600, to: 60 }}
        pitchDecay={0.15}
        oscillator={{ type: 'square' }}
        envelope={{ attack: 0.001, decay: 0.1, sustain: 0, release: 0.1 }}
        volume={-12}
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
          volume={2}
        />
      </Filter>
    )}
  </Sound>
)

/** A falling boom over a low rumble. */
const RockBreak: Component<{ id: string; from: number; to: number }> = (
  props
) => (
  <Sound id={props.id} duration={0.3} voices={6}>
    {() => (
      <>
        <MembraneSynth
          fall={{ from: props.from, to: props.to }}
          pitchDecay={0.2}
          envelope={{ attack: 0.001, decay: 1, sustain: 0, release: 1 }}
          volume={-10}
        />
        <Filter type="lowpass" frequency={100}>
          <NoiseSynth
            noise={{ type: 'pink' }}
            envelope={{ attack: 0.001, decay: 0.8, sustain: 0, release: 0.8 }}
            volume={-8}
          />
        </Filter>
      </>
    )}
  </Sound>
)

/** A long, slow fall under a wash of noise. */
const ShipDestroyed: Component = () => (
  <Sound id="ship-destroyed" duration={1.2} voices={2}>
    {() => (
      <>
        <MembraneSynth
          fall={{ from: 262, to: 16.4 }}
          pitchDecay={0.5}
          envelope={{ attack: 0.001, decay: 2.5, sustain: 0.1, release: 3 }}
          volume={-10}
        />
        <Filter type="lowpass" frequency={1500}>
          <NoiseSynth
            noise={{ type: 'white' }}
            envelope={{ attack: 0.001, decay: 1.5, sustain: 0.1, release: 0.5 }}
            volume={-16}
          />
        </Filter>
      </>
    )}
  </Sound>
)

/** Every sound in the game. Pitches are in Hz. Bigger rocks sound lower. */
const Sounds: Component = () => (
  <>
    <Shot />
    <Thruster />
    <RockBreak id="rock-break-large" from={440} to={27.5} />
    <RockBreak id="rock-break-medium" from={523} to={32.7} />
    <RockBreak id="rock-break-small" from={659} to={41.2} />
    <ShipDestroyed />
  </>
)

export default Sounds
