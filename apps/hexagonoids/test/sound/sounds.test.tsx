import { hold, play, release } from '@heygrady/solid-tone'
import { describe, expect, it } from 'vite-plus/test'
import { peakDb, pitchAt, renderSounds } from './renderSounds'

/** Peaks must stay under this, so the browser never clips them. */
const LOUDEST = -0.5
/** Quieter than this counts as nothing. */
const SILENT = -80

/** The middle of three hits, because the noise shifts each one a little. */
async function startPitch(id: string): Promise<number> {
  const pitches: number[] = []
  for (let hit = 0; hit < 3; hit++) {
    const samples = await renderSounds(0.12, [[0.1, () => play(id)]])
    pitches.push(pitchAt(samples, 0.1))
  }
  return pitches.sort((a, b) => a - b)[1] ?? Number.NaN
}

describe('game sounds', () => {
  it('are silent until something happens', async () => {
    expect(peakDb(await renderSounds(0.5, []))).toBeLessThan(SILENT)
  })

  it.each([
    ['shot', 0.5],
    ['rock-break-large', 1.5],
    ['rock-break-medium', 1.5],
    ['rock-break-small', 1.5],
    ['ship-destroyed', 3],
  ])('%s: is heard at once and ends in silence', async (id, seconds) => {
    const samples = await renderSounds(seconds + 0.2, [[0.1, () => play(id)]])

    expect(peakDb(samples, 0, 0.09)).toBeLessThan(SILENT)
    expect(peakDb(samples, 0.1, 0.13)).toBeGreaterThan(-30)
    expect(peakDb(samples)).toBeLessThan(LOUDEST)
    expect(peakDb(samples, seconds)).toBeLessThan(SILENT)
  })

  it.each([
    ['shot', 600],
    ['rock-break-large', 440],
    ['rock-break-medium', 523],
    ['rock-break-small', 659],
    ['ship-destroyed', 262],
  ])('%s: starts near %i Hz', async (id, intended) => {
    const measured = await startPitch(id)

    expect(measured).toBeGreaterThan(intended * 0.9)
    expect(measured).toBeLessThan(intended * 1.1)
  })

  it('start lower for bigger rocks', async () => {
    const large = await startPitch('rock-break-large')
    const medium = await startPitch('rock-break-medium')
    const small = await startPitch('rock-break-small')

    expect(large).toBeLessThan(medium)
    expect(medium).toBeLessThan(small)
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

  it('other ships are much quieter than the player', async () => {
    const peakOf = async (sound: () => void, stop = () => {}) =>
      peakDb(
        await renderSounds(0.6, [
          [0.1, sound],
          [0.5, stop],
        ])
      )
    const engineOf = (id: string) =>
      peakOf(
        () => hold(id),
        () => release(id)
      )
    const own = await peakOf(() => play('shot'))
    const other = await peakOf(() => play('other-shot', { velocity: 0.4 }))
    const ownEngine = await engineOf('thruster')
    const otherEngine = await engineOf('other-thruster')
    expect(own - other).toBeGreaterThan(6)
    expect(ownEngine - otherEngine).toBeGreaterThan(9)
  })

  it('does not clip in the thick of the arena', async () => {
    const samples = await renderSounds(3, [
      [0.1, () => hold('thruster')],
      [0.1, () => hold('other-thruster')],
      ...Array.from({ length: 10 }, (_, i) => {
        const shoot = () => {
          play('shot')
          play('other-shot', { velocity: 0.4 })
          play('other-shot', { velocity: 0.3 })
        }
        return [0.2 + i * 0.1, shoot] as const
      }),
      [0.5, () => play('other-ship-destroyed')],
      [0.6, () => play('rock-break-large')],
      [0.6, () => play('rock-break-medium', { velocity: 0.4 })],
      [0.7, () => play('ship-destroyed')],
      [1.5, () => release('thruster')],
      [1.5, () => release('other-thruster')],
    ])
    expect(peakDb(samples)).toBeLessThan(LOUDEST)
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
