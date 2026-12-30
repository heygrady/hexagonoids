import {
  Filter,
  FMSynth,
  MembraneSynth,
  NoiseSynth,
  Sound,
  Synth,
} from '@heygrady/solid-tone/components'
import { createAudioNode } from '@heygrady/solid-tone/primitives'
import { safeRamp } from '@heygrady/tone-core/nodes'
import type { Component, ParentComponent } from 'solid-js'
import { onCleanup } from 'solid-js'
import * as Tone from 'tone'
import { registerSoundControls, type SpatialChannel } from './gameAudio'

/** Persistent zero-churn stereo panner bus for spatialized arena channels. */
const SpatialBus: ParentComponent<{ channel: SpatialChannel }> = (props) => {
  let panner: Tone.Panner | undefined
  const { Provider } = createAudioNode(
    {},
    {
      factory: () => {
        panner = new Tone.Panner(0)
        return panner
      },
    }
  )
  const unregister = registerSoundControls({
    setSpatialPan: (channel, pan) => {
      if (channel !== props.channel || panner === undefined) return
      const clamped = Math.max(-0.7, Math.min(0.7, pan))
      safeRamp(panner.pan, clamped, 0.015)
    },
  })
  onCleanup(unregister)
  return <Provider>{props.children}</Provider>
}

/** Persistent dynamic lowpass filter for the player's speed-modulated thruster. */
const DynamicThrusterFilter: ParentComponent = (props) => {
  let filter: Tone.Filter | undefined
  const { Provider } = createAudioNode(
    {},
    {
      factory: () => {
        filter = new Tone.Filter({ type: 'lowpass', frequency: 600, Q: 1 })
        return filter
      },
    }
  )
  const unregister = registerSoundControls({
    setThrusterCutoff: (hz) => {
      if (filter === undefined) return
      const clamped = Math.max(400, Math.min(1400, hz))
      safeRamp(filter.frequency, clamped, 0.08)
    },
  })
  onCleanup(unregister)
  return <Provider>{props.children}</Provider>
}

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

const PlayerThruster: Component<{ volume: number }> = (props) => (
  <Sound id="thruster" voices={1}>
    {() => (
      <DynamicThrusterFilter>
        <NoiseSynth
          noise={{ type: 'pink' }}
          envelope={{ attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.3 }}
          volume={props.volume}
        />
      </DynamicThrusterFilter>
    )}
  </Sound>
)

const OtherThruster: Component<{ volume: number }> = (props) => (
  <Sound id="other-thruster" voices={1}>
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

/** Short 90ms filtered air-puff on thruster ignition edge. */
const ThrusterIgnite: Component = () => (
  <Sound id="thruster-ignite" duration={0.09} voices={2}>
    {() => (
      <Filter type="bandpass" frequency={820} Q={1.4}>
        <NoiseSynth
          noise={{ type: 'pink' }}
          envelope={{ attack: 0.004, decay: 0.085, sustain: 0, release: 0.04 }}
          volume={-14}
        />
      </Filter>
    )}
  </Sound>
)

/** A falling boom over a low rumble with tightened release tails for clean clusters. */
const RockBreak: Component<{ id: string; from: number; to: number }> = (
  props
) => (
  <Sound id={props.id} duration={0.3} voices={6}>
    {() => (
      <>
        <MembraneSynth
          fall={{ from: props.from, to: props.to }}
          pitchDecay={0.2}
          envelope={{ attack: 0.001, decay: 0.55, sustain: 0, release: 0.55 }}
          volume={-10}
        />
        <Filter type="lowpass" frequency={120}>
          <NoiseSynth
            noise={{ type: 'pink' }}
            envelope={{ attack: 0.001, decay: 0.5, sustain: 0, release: 0.45 }}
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

/** Deep rocky crunch for ship-rock collisions. */
const ShipRockCrash: Component = () => (
  <Sound id="ship-rock-crash" duration={0.9} voices={2}>
    {() => (
      <>
        <MembraneSynth
          fall={{ from: 220, to: 22 }}
          pitchDecay={0.42}
          envelope={{ attack: 0.001, decay: 1.4, sustain: 0.05, release: 1.2 }}
          volume={-9}
        />
        <Filter type="lowpass" frequency={420}>
          <NoiseSynth
            noise={{ type: 'pink' }}
            envelope={{
              attack: 0.001,
              decay: 0.9,
              sustain: 0.05,
              release: 0.6,
            }}
            volume={-10}
          />
        </Filter>
      </>
    )}
  </Sound>
)

/** Metallic hull clang for ship-ship collisions. */
const ShipShipClang: Component = () => (
  <Sound id="ship-ship-clang" duration={0.55} voices={2}>
    {() => (
      <>
        <FMSynth
          harmonicity={3.4}
          modulationIndex={14}
          oscillator={{ type: 'triangle' }}
          envelope={{ attack: 0.001, decay: 0.45, sustain: 0, release: 0.35 }}
          volume={-11}
        />
        <Filter type="bandpass" frequency={1800} Q={2.5}>
          <NoiseSynth
            noise={{ type: 'white' }}
            envelope={{ attack: 0.001, decay: 0.25, sustain: 0, release: 0.15 }}
            volume={-14}
          />
        </Filter>
      </>
    )}
  </Sound>
)

/** Crisp plasma pop/zap for bullet-ship kills. */
const BulletShipPop: Component = () => (
  <Sound id="bullet-ship-pop" duration={0.45} voices={2}>
    {() => (
      <>
        <MembraneSynth
          fall={{ from: 740, to: 55 }}
          pitchDecay={0.28}
          oscillator={{ type: 'sawtooth' }}
          envelope={{ attack: 0.001, decay: 0.45, sustain: 0, release: 0.35 }}
          volume={-11}
        />
        <Filter type="bandpass" frequency={2400} Q={1.2}>
          <NoiseSynth
            noise={{ type: 'white' }}
            envelope={{ attack: 0.001, decay: 0.18, sustain: 0, release: 0.12 }}
            volume={-15}
          />
        </Filter>
      </>
    )}
  </Sound>
)

/** Rising harmonic respawn shimmer locked to `activeKey`. */
const PlayerRespawn: Component = () => (
  <Sound id="player-respawn" duration={0.35} voices={2}>
    {() => (
      <Synth
        oscillator={{ type: 'triangle' }}
        envelope={{ attack: 0.02, decay: 0.22, sustain: 0.15, release: 0.35 }}
        volume={-14}
      />
    )}
  </Sound>
)

/** Key-locked pentatonic combo chime for rapid kills. */
const ComboChime: Component = () => (
  <Sound id="combo-chime" duration={0.14} voices={4}>
    {() => (
      <Synth
        oscillator={{ type: 'sine' }}
        envelope={{ attack: 0.004, decay: 0.16, sustain: 0, release: 0.22 }}
        volume={-16}
      />
    )}
  </Sound>
)

/** Atmospheric bandpass whoosh + `activeKey` shimmer for planet warps. */
const WorldWarp: Component = () => (
  <Sound id="world-warp" duration={0.45} voices={2}>
    {() => (
      <>
        <Filter type="bandpass" frequency={720} Q={1.1}>
          <NoiseSynth
            noise={{ type: 'pink' }}
            envelope={{
              attack: 0.06,
              decay: 0.35,
              sustain: 0.1,
              release: 0.45,
            }}
            volume={-14}
          />
        </Filter>
        <Synth
          oscillator={{ type: 'sine' }}
          envelope={{ attack: 0.04, decay: 0.3, sustain: 0.1, release: 0.5 }}
          volume={-16}
        />
      </>
    )}
  </Sound>
)

/** Transient combat SFX (shots, rock breaks, explosions, chimes) that duck the music bus. */
export const TransientSounds: Component = () => (
  <>
    <Shot id="shot" voices={6} />
    <SpatialBus channel="other-shot">
      <Shot id="other-shot" voices={3} />
    </SpatialBus>
    <SpatialBus channel="rock-break">
      <RockBreak id="rock-break-large" from={440} to={27.5} />
      <RockBreak id="rock-break-medium" from={523} to={32.7} />
      <RockBreak id="rock-break-small" from={659} to={41.2} />
    </SpatialBus>
    <ShipDestroyed id="ship-destroyed" />
    <ShipDestroyed id="other-ship-destroyed" />
    <ShipRockCrash />
    <ShipShipClang />
    <BulletShipPop />
    <ThrusterIgnite />
    <PlayerRespawn />
    <ComboChime />
    <WorldWarp />
  </>
)

/** Continuous engine loops routed outside the music-ducking sidechain. */
export const ContinuousSounds: Component = () => (
  <>
    <PlayerThruster volume={2} />
    {/* One quiet engine for all the other ships. */}
    <OtherThruster volume={-12} />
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
