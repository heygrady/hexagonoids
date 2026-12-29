import { describe, expect, it } from 'vite-plus/test'
import {
  loudnessAt,
  spatialAt,
} from '../../src/components/hexagonoids/sound/loudness'
import {
  createJitterRng,
  getActiveMusicKey,
  jitterPitch,
  jitterVelocity,
  pentatonicNoteForCombo,
  respawnNoteForKey,
  setActiveMusicKey,
} from '../../src/components/hexagonoids/sound/soundUtils'
import { impactSoundForCollision } from '../../src/components/hexagonoids/sound/useGameSounds'

describe('spatialAt spherical stereo panning & rolloff', () => {
  const ear = { x: 0, y: 1, z: 0 }
  const rightAxis = { x: 1, y: 0, z: 0 }

  it('centers directly overhead sounds with maximum gain and full bandwidth', () => {
    const res = spatialAt(ear, rightAxis, ear)
    expect(res.gain).toBeCloseTo(loudnessAt(ear, ear), 5)
    expect(res.pan).toBeCloseTo(0, 5)
    expect(res.cutoffHz).toBeGreaterThanOrEqual(11_000)
  })

  it('pans right-side events positive and left-side events negative within [-0.7, +0.7]', () => {
    const angle = (14 * Math.PI) / 180
    const rightPlace = { x: Math.sin(angle), y: Math.cos(angle), z: 0 }
    const leftPlace = { x: -Math.sin(angle), y: Math.cos(angle), z: 0 }

    const right = spatialAt(ear, rightAxis, rightPlace)
    const left = spatialAt(ear, rightAxis, leftPlace)

    expect(right.pan).toBeGreaterThan(0.2)
    expect(right.pan).toBeLessThanOrEqual(0.7)
    expect(left.pan).toBeLessThan(-0.2)
    expect(left.pan).toBeGreaterThanOrEqual(-0.7)
    expect(right.pan).toBeCloseTo(-left.pan, 4)
    expect(right.gain).toBeCloseTo(left.gain, 4)
    expect(right.cutoffHz).toBeLessThan(12_000)
    expect(right.cutoffHz).toBeGreaterThan(1_800)
  })

  it('silences sounds beyond EARSHOT', () => {
    const farAngle = (45 * Math.PI) / 180
    const far = spatialAt(ear, rightAxis, {
      x: Math.sin(farAngle),
      y: Math.cos(farAngle),
      z: 0,
    })
    expect(far.gain).toBe(0)
    expect(far.cutoffHz).toBe(1_800)
  })
})

describe('deterministic pitch/velocity jitter & key-locked combo chimes', () => {
  it('produces repeatable pitch and velocity variation within bounds', () => {
    const rngA = createJitterRng(0x12345678)
    const rngB = createJitterRng(0x12345678)

    for (let i = 0; i < 20; i++) {
      const pA = jitterPitch(600, 0.04, rngA)
      const pB = jitterPitch(600, 0.04, rngB)
      expect(pA).toBe(pB)
      expect(pA).toBeGreaterThanOrEqual(600 * 0.96)
      expect(pA).toBeLessThanOrEqual(600 * 1.04)

      const vA = jitterVelocity(1, rngA)
      const vB = jitterVelocity(1, rngB)
      expect(vA).toBe(vB)
      expect(vA).toBeGreaterThanOrEqual(0.85)
      expect(vA).toBeLessThanOrEqual(1.0)
    }
  })

  it('escalates pentatonic combo chimes monotonically in the active key', () => {
    setActiveMusicKey('C major')
    expect(getActiveMusicKey()).toBe('C major')

    const cNotes = Array.from({ length: 6 }, (_, step) =>
      pentatonicNoteForCombo('C major', step)
    )
    for (let i = 1; i < cNotes.length; i++) {
      expect(cNotes[i]).toBeGreaterThan(cNotes[i - 1] ?? 0)
    }

    const aMinStep0 = pentatonicNoteForCombo('A minor', 0)
    const aMinStep1 = pentatonicNoteForCombo('A minor', 1)
    // Minor pentatonic step 0 -> 1 is a minor third (+3 semitones)
    expect(aMinStep1 / aMinStep0).toBeCloseTo(2 ** (3 / 12), 4)

    // C major step 0 -> 1 is a major second (+2 semitones)
    expect((cNotes[1] ?? 0) / (cNotes[0] ?? 1)).toBeCloseTo(2 ** (2 / 12), 4)

    // Respawn note matches active tonic (C4 ~ 261.63 Hz, A4 ~ 440 Hz)
    expect(respawnNoteForKey('C major')).toBeCloseTo(261.63, 1)
    expect(respawnNoteForKey('A minor')).toBeCloseTo(440, 1)
  })
})

describe('collision impact differentiation', () => {
  it('maps ship-rock, ship-ship, and bullet-ship to distinct impact sounds', () => {
    expect(impactSoundForCollision('ship-rock')).toBe('ship-rock-crash')
    expect(impactSoundForCollision('ship-ship')).toBe('ship-ship-clang')
    expect(impactSoundForCollision('bullet-ship')).toBe('bullet-ship-pop')
  })
})
