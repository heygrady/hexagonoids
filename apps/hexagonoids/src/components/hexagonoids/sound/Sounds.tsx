import {
  Filter,
  MembraneSynth,
  NoiseSynth,
  Sound,
} from '@heygrady/solid-tone/components'
import type { Component } from 'solid-js'

/** A square wave that drops fast, like a zap. */
const Shot: Component<{ id: string; voices: number }> = (props) => (
  <Sound id={props.id} duration={0.15} voices={props.voices}>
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

const Thruster: Component<{ id: string; volume: number }> = (props) => (
  <Sound id={props.id} voices={1}>
    {() => (
      <Filter type="lowpass" frequency={600} Q={1}>
        <NoiseSynth
          noise={{ type: 'pink' }}
          envelope={{ attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.3 }}
          volume={props.volume}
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
const ShipDestroyed: Component<{ id: string }> = (props) => (
  <Sound id={props.id} duration={1.2} voices={2}>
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

/** Transient combat SFX (shots, rock breaks, explosions) that duck the music bus. */
export const TransientSounds: Component = () => (
  <>
    <Shot id="shot" voices={6} />
    <Shot id="other-shot" voices={3} />
    <RockBreak id="rock-break-large" from={440} to={27.5} />
    <RockBreak id="rock-break-medium" from={523} to={32.7} />
    <RockBreak id="rock-break-small" from={659} to={41.2} />
    <ShipDestroyed id="ship-destroyed" />
    <ShipDestroyed id="other-ship-destroyed" />
  </>
)

/** Continuous engine loops routed outside the music-ducking sidechain. */
export const ContinuousSounds: Component = () => (
  <>
    <Thruster id="thruster" volume={2} />
    {/* One quiet engine for all the other ships. */}
    <Thruster id="other-thruster" volume={-12} />
  </>
)

/** Every sound in the game. Pitches are in Hz. Bigger rocks sound lower. */
const Sounds: Component = () => (
  <>
    <TransientSounds />
    <ContinuousSounds />
  </>
)

export default Sounds
