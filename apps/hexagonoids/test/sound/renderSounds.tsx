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
