import { describe, expect, it } from 'vite-plus/test'

import {
  createStingerCooldown,
  parseKeyScale,
  STINGER_KINDS,
  stingerNotes,
} from '../../src/components/hexagonoids/music/stingers'

describe('stingers (via @heygrady/tone-session/stingers)', () => {
  it('parses keys across all supported modes and accidentals', () => {
    expect(parseKeyScale('C major')).toEqual({
      root: 0,
      intervals: [0, 2, 4, 5, 7, 9, 11],
    })
    expect(parseKeyScale('A minor')).toEqual({
      root: 9,
      intervals: [0, 2, 3, 5, 7, 8, 10],
    })
    expect(parseKeyScale('F# minor').root).toBe(6)
    expect(parseKeyScale('Bb minor').root).toBe(10)
    expect(parseKeyScale('D dorian').intervals).toEqual([0, 2, 3, 5, 7, 9, 10])
    expect(parseKeyScale('F lydian').intervals).toEqual([0, 2, 4, 6, 7, 9, 11])
  })

  it('produces strictly in-scale MIDI notes for every studio stinger kind', () => {
    const keys = [
      'A minor',
      'F# minor',
      'D dorian',
      'F lydian',
      'C major',
      'Bb minor',
    ]

    for (const key of keys) {
      const { root, intervals } = parseKeyScale(key)
      const allowed = new Set(intervals.map((step) => (root + step) % 12))
      for (const kind of STINGER_KINDS) {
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
    let clock = 1000
    const cooldown = createStingerCooldown({ victory: 2500 }, () => clock)
    expect(cooldown.canPlay('victory')).toBe(true)
    clock += 2499
    expect(cooldown.canPlay('victory')).toBe(false)
    clock += 1
    expect(cooldown.canPlay('victory')).toBe(true)
  })
})
