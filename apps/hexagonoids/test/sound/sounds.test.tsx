import { hold, play, release } from '@heygrady/solid-tone-core'
import { describe, expect, it } from 'vite-plus/test'
import { peakDb, renderSounds } from './renderSounds'

/** Peaks must stay under this, so the browser never clips them. */
const LOUDEST = -0.5
/** Quieter than this counts as nothing. */
const SILENT = -80

describe('game sounds', () => {
  it('are silent until something happens', async () => {
    expect(peakDb(await renderSounds(0.5, []))).toBeLessThan(SILENT)
  })

  it.each([
    ['shot', 0.5],
    ['rock-break-large', 1.5],
    ['rock-break-medium', 1.2],
    ['rock-break-small', 0.9],
    ['ship-destroyed', 1.9],
  ])('%s: is heard at once and ends in silence', async (id, seconds) => {
    const samples = await renderSounds(seconds + 0.2, [[0.1, () => play(id)]])

    expect(peakDb(samples, 0, 0.09)).toBeLessThan(SILENT)
    expect(peakDb(samples, 0.1, 0.13)).toBeGreaterThan(-30)
    expect(peakDb(samples)).toBeLessThan(LOUDEST)
    expect(peakDb(samples, seconds)).toBeLessThan(SILENT)
  })

  it('plays every shot at 10 shots a second', async () => {
    const times = Array.from({ length: 50 }, (_, i) => 0.1 + i / 10)
    const samples = await renderSounds(
      6,
      times.map((time) => [time, () => play('shot')] as const)
    )

    const peaks = times.map((time) => peakDb(samples, time, time + 0.05))
    expect(Math.max(...peaks) - Math.min(...peaks)).toBeLessThan(3)
    expect(peakDb(samples, 5.5)).toBeLessThan(SILENT)
  })

  it('holds the thruster until it is released', async () => {
    const samples = await renderSounds(3, [
      [0.1, () => hold('thruster')],
      [2, () => release('thruster')],
    ])

    expect(peakDb(samples, 0.2, 0.5)).toBeGreaterThan(-30)
    expect(peakDb(samples, 1.5, 2)).toBeGreaterThan(-30)
    expect(peakDb(samples, 2.5)).toBeLessThan(SILENT)
  })

  it('does not clip when five rocks break over the thruster', async () => {
    const samples = await renderSounds(3, [
      [0.1, () => hold('thruster')],
      ...['large', 'large', 'medium', 'medium', 'small'].map(
        (size) => [0.5, () => play(`rock-break-${size}`)] as const
      ),
      [1.5, () => release('thruster')],
    ])

    expect(peakDb(samples)).toBeLessThan(LOUDEST)
    expect(peakDb(samples, 2.5)).toBeLessThan(SILENT)
  })
})
