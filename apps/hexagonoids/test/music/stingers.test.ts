import { describe, expect, it } from 'vite-plus/test'

import {
  createStingerCooldown,
  parseKeyScale,
  STINGER_COOLDOWN_MS,
  stingerNotes,
} from '../../src/components/hexagonoids/music/stingers'

describe('stingers', () => {
  it('parses keys across all supported modes and accidentals', () => {
    expect(parseKeyScale('C major')).toEqual({
      rootMidi: 60,
      intervals: [0, 2, 4, 5, 7, 9, 11],
    })
    expect(parseKeyScale('A minor')).toEqual({
      rootMidi: 69,
      intervals: [0, 2, 3, 5, 7, 8, 10],
    })
    expect(parseKeyScale('F# minor').rootMidi).toBe(66)
    expect(parseKeyScale('Bb minor').rootMidi).toBe(70)
    expect(parseKeyScale('D dorian').intervals).toEqual([0, 2, 3, 5, 7, 9, 10])
    expect(parseKeyScale('F lydian').intervals).toEqual([0, 2, 4, 6, 7, 9, 11])
  })

  it('produces strictly in-scale MIDI notes for every stinger kind', () => {
    const keys = [
      'A minor',
      'F# minor',
      'D dorian',
      'F lydian',
      'C major',
      'Bb minor',
    ]
    const kinds = ['start', 'arrive', 'win', 'loss'] as const

    for (const key of keys) {
      const { rootMidi, intervals } = parseKeyScale(key)
      const allowed = new Set(intervals.map((step) => (rootMidi + step) % 12))
      for (const kind of kinds) {
        const notes = stingerNotes(kind, key)
        expect(notes.length).toBeGreaterThan(0)
        for (const note of notes) {
          expect(allowed.has(((note.midi % 12) + 12) % 12)).toBe(true)
          expect(note.velocity).toBeGreaterThan(0)
          expect(note.velocity).toBeLessThanOrEqual(1)
          expect(note.duration).toBeGreaterThan(0)
        }
      }
    }
  })

  it('enforces cooldown gating against rapid triggers', () => {
    const allow = createStingerCooldown(STINGER_COOLDOWN_MS)
    expect(allow(1000)).toBe(true)
    expect(allow(1000 + STINGER_COOLDOWN_MS - 1)).toBe(false)
    expect(allow(1000 + STINGER_COOLDOWN_MS)).toBe(true)
  })
})
