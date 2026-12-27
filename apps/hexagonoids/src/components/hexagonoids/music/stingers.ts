export type StingerKind = 'start' | 'arrive' | 'win' | 'loss'

export interface StingerNote {
  readonly offset: number
  readonly midi: number
  readonly duration: number
  readonly velocity: number
}

export interface KeyScale {
  readonly rootMidi: number
  readonly intervals: readonly number[]
}

/** Minimum interval between stingers so rapid transitions never spam or overlap. */
export const STINGER_COOLDOWN_MS = 2500

const NOTE_OFFSETS: Record<string, number> = {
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

const MODE_INTERVALS: Record<string, readonly number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
}

const DEFAULT_KEY: KeyScale = {
  rootMidi: 69, // A4
  intervals: [0, 2, 3, 5, 7, 8, 10],
}

/**
 * Parses a sheet key string such as `"A minor"`, `"F# minor"`, `"D dorian"`,
 * `"F lydian"`, `"C major"`, or `"Bb minor"` into its octave-4 root MIDI note
 * and diatonic scale intervals.
 */
export function parseKeyScale(key: string): KeyScale {
  const match = /^\s*([A-Ga-g][#b]?)\s+([A-Za-z]+)\s*$/.exec(key)
  if (match === null) return DEFAULT_KEY
  const rawNote = match[1] ?? ''
  const rawMode = (match[2] ?? '').toLowerCase()
  const normalizedNote =
    rawNote.charAt(0).toUpperCase() + rawNote.slice(1).toLowerCase()
  const pitchClass = NOTE_OFFSETS[normalizedNote]
  const intervals = MODE_INTERVALS[rawMode]
  if (pitchClass === undefined || intervals === undefined) return DEFAULT_KEY
  return { rootMidi: 60 + pitchClass, intervals }
}

/** Converts a 0-based scale degree (supporting negative or > 6 degrees) to MIDI. */
function degreeToMidi(
  scale: KeyScale,
  degree: number,
  octaveShift = 0
): number {
  const len = scale.intervals.length
  const octave = Math.floor(degree / len) + octaveShift
  const index = ((degree % len) + len) % len
  const interval = scale.intervals[index] ?? 0
  return scale.rootMidi + octave * 12 + interval
}

/** Returns key-locked stinger notes harmonized strictly to the given song key. */
export function stingerNotes(
  kind: StingerKind,
  key: string
): readonly StingerNote[] {
  const scale = parseKeyScale(key)
  switch (kind) {
    case 'start':
      return [
        {
          offset: 0,
          midi: degreeToMidi(scale, 0),
          duration: 0.9,
          velocity: 0.45,
        },
        {
          offset: 0.11,
          midi: degreeToMidi(scale, 4),
          duration: 0.9,
          velocity: 0.5,
        },
        {
          offset: 0.22,
          midi: degreeToMidi(scale, 7),
          duration: 0.9,
          velocity: 0.55,
        },
      ]
    case 'arrive':
      return [
        {
          offset: 0,
          midi: degreeToMidi(scale, 7),
          duration: 1.4,
          velocity: 0.4,
        },
        {
          offset: 0.14,
          midi: degreeToMidi(scale, 4),
          duration: 1.4,
          velocity: 0.4,
        },
        {
          offset: 0.28,
          midi: degreeToMidi(scale, 0),
          duration: 1.4,
          velocity: 0.4,
        },
        {
          offset: 0.28,
          midi: degreeToMidi(scale, 8),
          duration: 1.4,
          velocity: 0.35,
        },
      ]
    case 'win':
      return [
        {
          offset: 0,
          midi: degreeToMidi(scale, 0),
          duration: 1.5,
          velocity: 0.5,
        },
        {
          offset: 0.12,
          midi: degreeToMidi(scale, 2),
          duration: 1.5,
          velocity: 0.5,
        },
        {
          offset: 0.24,
          midi: degreeToMidi(scale, 4),
          duration: 1.5,
          velocity: 0.52,
        },
        {
          offset: 0.36,
          midi: degreeToMidi(scale, 7),
          duration: 1.5,
          velocity: 0.55,
        },
        {
          offset: 0.48,
          midi: degreeToMidi(scale, 8),
          duration: 1.5,
          velocity: 0.55,
        },
      ]
    case 'loss':
      return [
        {
          offset: 0,
          midi: degreeToMidi(scale, 4, -1),
          duration: 1.6,
          velocity: 0.35,
        },
        {
          offset: 0.2,
          midi: degreeToMidi(scale, 2, -1),
          duration: 1.6,
          velocity: 0.35,
        },
        {
          offset: 0.45,
          midi: degreeToMidi(scale, 0, -1),
          duration: 1.6,
          velocity: 0.35,
        },
      ]
  }
}

/** Tracks cooldown gating so rapid state transitions never stack stingers. */
export function createStingerCooldown(cooldownMs = STINGER_COOLDOWN_MS) {
  let lastPlayedAt = Number.NEGATIVE_INFINITY
  return (now: number): boolean => {
    if (now - lastPlayedAt < cooldownMs) return false
    lastPlayedAt = now
    return true
  }
}
