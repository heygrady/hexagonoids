import '../helpers/webAudio'
import { renderOffline, SafeOutput } from '@heygrady/solid-tone-core/internal'
import Sounds from '../../src/components/hexagonoids/sound/Sounds'

const SAMPLE_RATE = 44_100

/** The audio that would reach the speakers if these events happened. */
export const renderSounds = (
  seconds: number,
  events: ReadonlyArray<readonly [time: number, action: () => void]>
): Promise<Float32Array> =>
  renderOffline(
    seconds,
    () => (
      <SafeOutput>
        <Sounds />
      </SafeOutput>
    ),
    events,
    SAMPLE_RATE
  )

/** Loudest sample between two times in seconds, in dBFS. */
export function peakDb(samples: Float32Array, from = 0, to = Infinity): number {
  const peak = samples
    .subarray(from * SAMPLE_RATE, Math.min(to * SAMPLE_RATE, samples.length))
    .reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)
  return 20 * Math.log10(peak)
}

/** The pitch in Hz of the first whole wave after a time in seconds. */
export function pitchAt(samples: Float32Array, time: number): number {
  const rises: number[] = []
  for (
    let i = Math.ceil(time * SAMPLE_RATE);
    rises.length < 2 && i < samples.length;
    i++
  ) {
    const [before, after] = [samples[i - 1] ?? 0, samples[i] ?? 0]
    if (before < 0 && after >= 0) rises.push(i - after / (after - before))
  }
  const [first = Number.NaN, second = Number.NaN] = rises
  return SAMPLE_RATE / (second - first)
}
