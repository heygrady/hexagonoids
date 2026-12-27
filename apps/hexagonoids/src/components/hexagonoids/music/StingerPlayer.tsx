import type { WorldId } from '@heygrady/hexagonoids-engine'
import { createAudioEffect, useUpstream } from '@heygrady/solid-tone/primitives'
import { safeRamp } from '@heygrady/tone-core/nodes'
import { type Component, createEffect, onCleanup } from 'solid-js'
import * as Tone from 'tone'

import { useEngine } from '../engine/EngineProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import type { Phase } from '../menu/screenState'
import {
  createStingerCooldown,
  type StingerKind,
  stingerNotes,
} from './stingers'

export interface StingersProps {
  /** Whether audio output is active. */
  playing: boolean
  /** Current song key (e.g. `"A minor"`), keeping stingers strictly in tune. */
  activeKey: string
  /** Music bus volume in dB (`-Infinity` mutes). */
  volume: number
}

const DEFAULT_FILTER_HZ = 2200
const STINGER_TRIM_DB = -4
const COOLDOWNS = {
  victory: 2500,
  levelUp: 2500,
  pickup: 2500,
  danger: 2500,
  death: 2500,
}

/**
 * Plays warm, key-locked harmonic stingers inside `<MusicRoom>` so they share
 * music volume, pause attenuation, and ducking without touching SFX.
 */
const StingerPlayer: Component<StingersProps> = (props) => {
  const upstream = useUpstream()
  const { screen } = useGameScreen()
  const { state } = useEngine()
  const cooldown = createStingerCooldown(COOLDOWNS)

  const output = new Tone.Volume(-Infinity)
  const filter = new Tone.Filter({
    type: 'lowpass',
    frequency: DEFAULT_FILTER_HZ,
    Q: 0.7,
  })
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.04, decay: 0.25, sustain: 0.35, release: 0.9 },
  })
  synth.chain(filter, output)
  if (upstream !== null) {
    output.connect(upstream)
  } else {
    output.toDestination()
  }

  onCleanup(() => {
    synth.releaseAll()
    synth.dispose()
    filter.dispose()
    output.dispose()
  })

  createAudioEffect(
    () => ({ playing: props.playing, volume: props.volume }),
    ({ playing, volume }) => {
      const target =
        playing && Number.isFinite(volume)
          ? volume + STINGER_TRIM_DB
          : -Infinity
      safeRamp(output.volume, target, 0.05)
    }
  )

  const trigger = (kind: StingerKind) => {
    if (!props.playing || !Number.isFinite(props.volume)) return
    if (!cooldown.canPlay(kind)) return
    const now = Tone.now() + 0.02
    const notes = stingerNotes(kind, props.activeKey)
    for (const note of notes) {
      const freq = Tone.Frequency(note.midi, 'midi').toFrequency()
      synth.triggerAttackRelease(
        freq,
        note.duration,
        now + note.delay,
        note.velocity
      )
    }
  }

  let prevPhase: Phase | undefined
  createEffect(
    () => screen().phase,
    (phase) => {
      const before = prevPhase
      prevPhase = phase
      if (before === undefined || before === phase) return
      if (phase === 'playing' && (before === 'title' || before === 'over')) {
        trigger('levelUp')
      } else if (phase === 'over') {
        trigger('death')
      }
    }
  )

  let prevWorld: WorldId | undefined
  createEffect(
    () => state.world.id,
    (worldId) => {
      const before = prevWorld
      prevWorld = worldId
      if (before === undefined || before === worldId) return
      trigger('pickup')
    }
  )

  return null
}

export default StingerPlayer
