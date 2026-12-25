import * as audio from '@heygrady/solid-tone'

/** Every sound in the game. `Sounds.tsx` makes them. */
export type SoundId =
  | 'shot'
  | 'thruster'
  | 'rock-break-large'
  | 'rock-break-medium'
  | 'rock-break-small'
  | 'ship-destroyed'
  // From the other ships in the arena. They have voices of their own, so they never cut off the player's.
  | 'other-shot'
  | 'other-thruster'
  | 'other-ship-destroyed'

// The game makes sound through these four only. They do nothing while there is
// no audio, and they never throw.

/** Play a sound once. */
export const play = (id: SoundId): void => audio.play(id)

/** Play a sound once, but softer. A loudness of 1 is the same as `play`. */
export const playSoftly = (id: SoundId, loudness: number): void =>
  audio.play(id, { velocity: loudness })

/** Keep a sound going until `release`. The game asks on every frame. */
export const hold = (id: SoundId): void => audio.hold(id)

export const release = (id: SoundId): void => audio.release(id)
