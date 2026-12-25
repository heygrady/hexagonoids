import * as audio from '@heygrady/solid-tone'

/** Every sound in the game. `Sounds.tsx` makes them. */
export type SoundId =
  | 'shot'
  | 'thruster'
  | 'rock-break-large'
  | 'rock-break-medium'
  | 'rock-break-small'
  | 'ship-destroyed'

// The game makes sound through these three only. They do nothing while there is
// no audio, and they never throw.

/** Play a sound once. */
export const play = (id: SoundId): void => audio.play(id)

/** Keep a sound going until `release`. The game asks on every frame. */
export const hold = (id: SoundId): void => audio.hold(id)

export const release = (id: SoundId): void => audio.release(id)
