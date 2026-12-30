import * as audio from '@heygrady/solid-tone'
import type { PlayOptions } from '@heygrady/solid-tone'

/** Every sound in the game. `Sounds.tsx` makes them. */
export type SoundId =
  | 'shot'
  | 'thruster'
  | 'thruster-ignite'
  | 'rock-break-large'
  | 'rock-break-medium'
  | 'rock-break-small'
  | 'ship-destroyed'
  | 'ship-rock-crash'
  | 'ship-ship-clang'
  | 'bullet-ship-pop'
  | 'player-respawn'
  | 'combo-chime'
  | 'world-warp'
  // From the other ships in the arena. They have voices of their own, so they never cut off the player's.
  | 'other-shot'
  | 'other-thruster'
  | 'other-ship-destroyed'

export type SpatialChannel = 'other-shot' | 'rock-break'

export interface SoundControls {
  readonly setThrusterCutoff?: ((hz: number) => void) | undefined
  readonly setSpatialPan?:
    | ((channel: SpatialChannel, pan: number) => void)
    | undefined
}

let controls: SoundControls = {}

/** Register imperative zero-churn audio controls mounted by `Sounds.tsx`. */
export function registerSoundControls(next: SoundControls): () => void {
  controls = { ...controls, ...next }
  return () => {
    controls = {
      ...(next.setThrusterCutoff === undefined && {
        setThrusterCutoff: controls.setThrusterCutoff,
      }),
      ...(next.setSpatialPan === undefined && {
        setSpatialPan: controls.setSpatialPan,
      }),
    }
  }
}

/** Smoothly modulate the player's thruster lowpass cutoff (`400..1400 Hz`). */
export function setThrusterCutoff(hz: number): void {
  controls.setThrusterCutoff?.(hz)
}

/** Set the stereo pan (`-0.7..+0.7`) on a spatialized arena channel before playing. */
export function setSpatialPan(channel: SpatialChannel, pan: number): void {
  controls.setSpatialPan?.(channel, pan)
}

// The game makes sound through these helpers only. They do nothing while there is
// no audio, and they never throw.

/** Play a sound once (optionally with pitch/velocity nuance). */
export const play = (id: SoundId, options?: PlayOptions): void =>
  options === undefined ? audio.play(id) : audio.play(id, options)

/** Play a sound once, but softer. A loudness of 1 is the same as `play`. */
export const playSoftly = (
  id: SoundId,
  loudness: number,
  options?: Omit<PlayOptions, 'velocity'>
): void =>
  audio.play(
    id,
    options === undefined
      ? { velocity: loudness }
      : { ...options, velocity: loudness }
  )

/** Keep a sound going until `release`. The game asks on every frame. */
export const hold = (id: SoundId): void => audio.hold(id)

export const release = (id: SoundId): void => audio.release(id)
