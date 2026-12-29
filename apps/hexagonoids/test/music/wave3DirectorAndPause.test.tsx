import '../helpers/webAudio'
import { hold, play, release } from '@heygrady/solid-tone'
import {
  Destination,
  Gain,
  renderOffline,
  SafeOutput,
} from '@heygrady/solid-tone/components'
import { useUpstream } from '@heygrady/solid-tone/primitives'
import { untrack } from 'solid-js'
import { Oscillator } from 'tone'
import { describe, expect, it } from 'vite-plus/test'

import {
  aimTrack,
  stationForTrack,
} from '../../src/components/hexagonoids/music/moods'
import { MusicRoom } from '../../src/components/hexagonoids/music/MusicRoom'
import { resolveTrackContext } from '../../src/components/hexagonoids/music/useMoods'
import {
  ContinuousSounds,
  TransientSounds,
} from '../../src/components/hexagonoids/sound/Sounds'

const RATE = 44_100

const Hum = (props: { frequency: number; gain: number }) => {
  const output = useUpstream()
  const hum = untrack(
    () =>
      new Oscillator({
        frequency: props.frequency,
        volume: 20 * Math.log10(props.gain),
      })
  )
  if (output !== null) hum.connect(output)
  hum.start(0)
  return null
}

const Music = (props: { frequency: number; gain: number }) => {
  const sounds = useUpstream()
  return (
    <Destination>
      <MusicRoom sounds={sounds} paused={false}>
        <Hum frequency={props.frequency} gain={props.gain} />
      </MusicRoom>
    </Destination>
  )
}

function toneIn(
  samples: Float32Array,
  frequency: number,
  from: number,
  to: number
) {
  let [cosine, sine] = [0, 0]
  const [start, end] = [Math.round(from * RATE), Math.round(to * RATE)]
  for (let i = start; i < end; i++) {
    const angle = (2 * Math.PI * frequency * i) / RATE
    cosine += (samples[i] ?? 0) * Math.cos(angle)
    sine += (samples[i] ?? 0) * Math.sin(angle)
  }
  return (2 * Math.hypot(cosine, sine)) / (end - start)
}

describe('wave 3 hexagonoids music director & pause/ducking fixes', () => {
  it('preserves active gameplay station/track across pause and resume', () => {
    const playingCtx = resolveTrackContext('playing', null, false)
    const pausedCtx = resolveTrackContext('playing', null, false)
    const resumedCtx = resolveTrackContext('playing', null, false)

    expect(playingCtx).toBe('playing')
    expect(pausedCtx).toBe('playing')
    expect(resumedCtx).toBe('playing')

    const before = aimTrack(playingCtx, 'cinder')
    const duringPause = aimTrack(pausedCtx, 'cinder', {
      prevContext: playingCtx,
    })
    const afterResume = aimTrack(resumedCtx, 'cinder', {
      prevContext: pausedCtx,
    })

    expect(stationForTrack(duringPause)).toBe(stationForTrack(before))
    expect(stationForTrack(afterResume)).toBe(stationForTrack(before))
    expect(duringPause.sheet).toBe(before.sheet)
    expect(afterResume.sheet).toBe(before.sheet)
  })

  it('keeps music unpinned by continuous thruster while still ducking for transient combat SFX', async () => {
    const pitch = 15_000
    const samples = await renderOffline(
      7,
      () => (
        <SafeOutput>
          <ContinuousSounds />
          <Gain gain={1}>
            <TransientSounds />
            <Music frequency={pitch} gain={0.1} />
          </Gain>
        </SafeOutput>
      ),
      [
        [2.5, () => hold('thruster')],
        [4.0, () => release('thruster')],
        [4.5, () => play('rock-break-large')],
        [4.7, () => play('shot')],
      ],
      RATE
    )

    const baseline = toneIn(samples, pitch, 2.0, 2.4)
    const duringThruster = toneIn(samples, pitch, 3.0, 3.8)
    const duringCombat = toneIn(samples, pitch, 4.55, 4.95)
    const afterRecovery = toneIn(samples, pitch, 5.8, 6.4)

    // Continuous thruster does NOT pin music down.
    expect(duringThruster / baseline).toBeGreaterThan(0.95)
    // Transient explosion + shot ducks music cleanly and recovers quickly.
    expect(duringCombat / baseline).toBeLessThan(0.85)
    expect(afterRecovery / baseline).toBeGreaterThan(0.95)
  })
})
