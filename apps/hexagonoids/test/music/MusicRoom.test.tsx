import '../helpers/webAudio'
import { hold, play, release } from '@heygrady/solid-tone'
import {
  Destination,
  renderOffline,
  SafeOutput,
} from '@heygrady/solid-tone/components'
import { useUpstream } from '@heygrady/solid-tone/primitives'
import { type Accessor, createSignal, untrack } from 'solid-js'
import { Oscillator } from 'tone'
import { afterEach, expect, it, vi } from 'vite-plus/test'

import { MusicRoom } from '../../src/components/hexagonoids/music/MusicRoom'
import Sounds from '../../src/components/hexagonoids/sound/Sounds'

const RATE = 44_100
type Events = ReadonlyArray<readonly [time: number, action: () => void]>

/** A plain tone in place of the music. */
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

/** Placed as in the game: the music is among the sounds, and goes to the speakers by itself. */
const Music = (props: { frequency: number; gain: number; paused: boolean }) => {
  const sounds = useUpstream()
  return (
    <Destination>
      <MusicRoom sounds={sounds} paused={props.paused}>
        <Hum frequency={props.frequency} gain={props.gain} />
      </MusicRoom>
    </Destination>
  )
}

const renderBoth = (
  seconds: number,
  events: Events,
  {
    frequency = 200,
    gain = 0.1,
    paused = () => false,
  }: { frequency?: number; gain?: number; paused?: Accessor<boolean> } = {}
) =>
  renderOffline(
    seconds,
    () => (
      <SafeOutput>
        <Sounds />
        <Music frequency={frequency} gain={gain} paused={paused()} />
      </SafeOutput>
    ),
    events,
    RATE
  )

/** How much of one tone there is between two times: 1 is a full sine wave. */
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

/** The same noise in each run, so that two runs can be compared. */
function repeatRandom() {
  let state = 1
  vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (Math.imul(state, 48_271) >>> 0) % 2_147_483_647
    return state / 2_147_483_647
  })
}

afterEach(() => vi.restoreAllMocks())

it('comes in slowly, and is not touched without sounds', async () => {
  const samples = await renderBoth(4, [])
  expect(toneIn(samples, 200, 0, 0.1)).toBeLessThan(0.01)
  expect(toneIn(samples, 200, 3, 4)).toBeCloseTo(0.1, 2)
})

it('makes room while there is a lot to hear, and comes back', async () => {
  // A tone that is not in the sounds, so that only the music is measured.
  const pitch = 15_000
  const samples = await renderBoth(
    8,
    [
      [3, () => hold('thruster')],
      [3.5, () => play('rock-break-large')],
      [4, () => play('shot')],
      [5, () => release('thruster')],
    ],
    { frequency: pitch }
  )
  const before = toneIn(samples, pitch, 2.5, 3)
  const during = toneIn(samples, pitch, 4, 5)
  expect(during / before).toBeGreaterThan(0.5)
  expect(during / before).toBeLessThan(0.75)
  expect(toneIn(samples, pitch, 7, 8)).toBeCloseTo(before, 2)
})

it('is quieter and duller in a pause', async () => {
  const pauseIt = async (frequency: number) => {
    const [paused, setPaused] = createSignal(false)
    const samples = await renderBoth(8, [[3, () => setPaused(true)]], {
      frequency,
      paused,
    })
    return toneIn(samples, frequency, 7, 8) / toneIn(samples, frequency, 2.5, 3)
  }
  const low = await pauseIt(100)
  expect(low).toBeGreaterThan(0.3)
  expect(low).toBeLessThan(0.5)
  expect(await pauseIt(3000)).toBeLessThan(0.05)
})

it('leaves every sound as it is, to the last bit', async () => {
  const events: Events = [
    [0.1, () => play('shot')],
    [0.2, () => play('rock-break-large')],
    [0.5, () => play('ship-destroyed')],
    [0.6, () => play('shot')],
  ]
  const renderAlone = () =>
    renderOffline(
      3,
      () => (
        <SafeOutput>
          <Sounds />
        </SafeOutput>
      ),
      events,
      RATE
    )
  // Tone.js makes its noise the first time, and keeps it.
  await renderAlone()
  repeatRandom()
  const alone = await renderAlone()
  repeatRandom()
  // Without any level, so that all that is heard is the sounds.
  const both = await renderBoth(3, events, { gain: 0 })
  expect(alone.some((sample) => Math.abs(sample) > 0.1)).toBe(true)
  // Not `toEqual`: it would print every sample.
  const firstOther = both.findIndex((sample, at) => sample !== alone[at])
  expect(firstOther).toBe(-1)
})
