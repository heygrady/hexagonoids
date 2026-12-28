import { safeRamp } from '@heygrady/tone-core/nodes'
import { Filter, Follower, Gain, WaveShaper } from 'tone'
import { ToneAudioNode } from 'tone/build/esm/core/context/ToneAudioNode.js'

/** In a pause: how loud the music is, and what is left of its highs, in Hz. */
const PAUSED_LEVEL = 0.4
const PAUSED_CUTOFF = 600
/** Above everything that one can hear. */
const OPEN_CUTOFF = 20_000
/** Seconds to get there and back. */
const PAUSE_GLIDE = 1.2
/** Seconds in which the music comes in at first. */
const FADE_IN = 2

/** How much of the music goes away for the loudest sounds: this is 5 dB. */
const DEEPEST_DIP = 0.44
/** It is that deep when the sounds are so loud on average, from 0 to 1. An engine is at 0.06, and a fight at 0.07. */
const LOUD = 0.07
/** Seconds in which it follows the sounds. So it goes down for a fight, and does not shake with each shot. */
const DIP_GLIDE = 0.6

/**
 * What the music goes through on its way to the speakers.
 *
 * ```
 * music → level → filter → room for the sounds → speakers
 *                             ↑
 * sounds of the game → how loud they are
 * ```
 *
 * It only listens to the sounds, and never changes them. All of it happens on the audio thread, so it is never late.
 */
export class MusicRoomNode extends ToneAudioNode {
  override readonly name = 'MusicRoomNode'
  override readonly input: Gain
  override readonly output: Gain
  private readonly filter: Filter
  private readonly loudness: Follower
  private readonly dip: WaveShaper
  private readonly down: Gain
  private paused = false

  constructor() {
    super()
    const { context } = this
    this.input = new Gain({ context, gain: 0 })
    this.filter = new Filter({
      context,
      type: 'lowpass',
      frequency: OPEN_CUTOFF,
      Q: 0.5,
    })
    this.output = new Gain({ context, gain: 1 })
    this.input.chain(this.filter, this.output)

    this.loudness = new Follower({ context, smoothing: DIP_GLIDE })
    this.dip = new WaveShaper({
      context,
      mapping: (level: number) => {
        const safe = Number.isFinite(level) ? level : 0
        return Math.min(1, Math.max(0, safe) / LOUD) * DEEPEST_DIP
      },
      length: 1025,
    })
    // Its gain is added to the one of the output, which stays 1.
    this.down = new Gain({ context, gain: -1 })
    this.loudness.chain(this.dip, this.down)
    this.down.connect(this.output.gain)
    safeRamp(this.input.gain, 1, FADE_IN)
  }

  /** Make room for what comes out of a node. Returns what ends that. */
  listenTo(sounds: ToneAudioNode): () => void {
    sounds.connect(this.loudness)
    return () => {
      sounds.disconnect(this.loudness)
    }
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return
    this.paused = paused
    safeRamp(this.input.gain, paused ? PAUSED_LEVEL : 1, PAUSE_GLIDE)
    safeRamp(
      this.filter.frequency,
      paused ? PAUSED_CUTOFF : OPEN_CUTOFF,
      PAUSE_GLIDE
    )
  }

  override dispose(): this {
    super.dispose()
    for (const node of [
      this.input,
      this.output,
      this.filter,
      this.loudness,
      this.dip,
      this.down,
    ]) {
      node.dispose()
    }
    return this
  }
}
