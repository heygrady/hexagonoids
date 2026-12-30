/**
 * Pure, deterministic sound-design helpers (zero Tone.js dependency):
 * - Seeded pitch & velocity jitter (zero `Math.random()`)
 * - Active musical key sharing between `<GameMusic>` and gameplay SFX
 * - Key-locked pentatonic combo chimes & harmonic respawn notes
 */

const NOTE_PC: Readonly<Record<string, number>> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
}

const MINOR_PENTATONIC = [0, 3, 5, 7, 10] as const
const MAJOR_PENTATONIC = [0, 2, 4, 7, 9] as const

let currentMusicKey = 'A minor'

/** Update the live musical key shared with key-locked gameplay SFX. */
export function setActiveMusicKey(key: string): void {
  if (key.trim().length > 0) currentMusicKey = key
}

/** Read the current musical key (e.g. `'A minor'`, `'F lydian'`). */
export function getActiveMusicKey(): string {
  return currentMusicKey
}

/** Tiny deterministic xorshift32 PRNG returning values in `[0, 1)`. */
export function createJitterRng(seed = 0x5eed1234): () => number {
  let state = seed >>> 0 || 0x12345678
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 0x100000000
  }
}

/** Apply symmetric fractional pitch jitter (e.g. `spread = 0.04` for ±4%). */
export function jitterPitch(
  baseHz: number,
  spread: number,
  rng: () => number
): number {
  const delta = (rng() * 2 - 1) * spread
  return baseHz * (1 + delta)
}

/** Apply subtle organic velocity variation (`0.85..1.0` of `baseVelocity`). */
export function jitterVelocity(
  baseVelocity: number,
  rng: () => number
): number {
  const factor = 0.85 + rng() * 0.15
  return Math.max(0.01, Math.min(1, baseVelocity * factor))
}

function parseKey(keyText: string): { rootPc: number; isMajor: boolean } {
  const parts = keyText.trim().split(/\s+/)
  const tonic = parts[0] ?? 'A'
  const mode = (parts[1] ?? 'minor').toLowerCase()
  const rootPc = NOTE_PC[tonic] ?? 9
  const isMajor = mode === 'major' || mode === 'lydian' || mode === 'mixolydian'
  return { rootPc, isMajor }
}

function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/**
 * Compute an ascending key-locked pentatonic frequency in Hz for a rapid-kill
 * combo step (`0..9`, spanning 2 octaves above C5).
 */
export function pentatonicNoteForCombo(
  keyText: string,
  comboStep: number
): number {
  const { rootPc, isMajor } = parseKey(keyText)
  const scale = isMajor ? MAJOR_PENTATONIC : MINOR_PENTATONIC
  const clamped = Math.max(0, Math.min(9, Math.floor(comboStep)))
  const octave = Math.floor(clamped / scale.length)
  const degree = scale[clamped % scale.length] ?? 0
  const midi = 72 + rootPc + octave * 12 + degree
  return midiToHz(midi)
}

/**
 * Compute a warm tonic frequency in Hz (around C4–B4) for harmonic respawn
 * shimmers and world-warp transitions locked to the active musical key.
 */
export function respawnNoteForKey(keyText: string): number {
  const { rootPc } = parseKey(keyText)
  return midiToHz(60 + rootPc)
}
