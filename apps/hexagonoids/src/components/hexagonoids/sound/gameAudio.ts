/** Every sound in the game. */
export type SoundId =
  | 'shot'
  | 'thruster'
  | 'rock-break-large'
  | 'rock-break-medium'
  | 'rock-break-small'
  | 'ship-destroyed'

/** What the game needs from the code that makes the sounds. */
export interface SoundPlayer {
  play: (id: SoundId) => void
  /** Start a sound that lasts until `release`. The game asks on every frame. */
  hold: (id: SoundId) => void
  release: (id: SoundId) => void
  mute: (muted: boolean) => void
}

let player: SoundPlayer | null = null
let isMuted = false
let hasWarned = false

/** A sound that fails must never stop the game. */
function attempt(action: (player: SoundPlayer) => void): void {
  if (player === null) return
  try {
    action(player)
  } catch (error) {
    if (!hasWarned) console.warn('A sound failed:', error)
    hasWarned = true
  }
}

/** Until something is connected, the game is silent. */
export function connectPlayer(next: SoundPlayer): void {
  player = next
  attempt((connected) => connected.mute(isMuted))
}

export const play = (id: SoundId): void => attempt((p) => p.play(id))
export const hold = (id: SoundId): void => attempt((p) => p.hold(id))
export const release = (id: SoundId): void => attempt((p) => p.release(id))
export const mute = (muted: boolean): void => {
  isMuted = muted
  attempt((p) => p.mute(muted))
}
