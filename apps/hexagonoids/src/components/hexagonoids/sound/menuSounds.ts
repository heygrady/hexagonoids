import * as Tone from 'tone'

const TICK_COOLDOWN_MS = 45
let lastTickAt = -Infinity

function getRunningContext(): BaseAudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (
      typeof Tone.getDestination === 'function' &&
      Tone.getDestination().mute
    ) {
      return null
    }
    const raw = Tone.getContext().rawContext
    return raw.state === 'running' ? raw : null
  } catch {
    return null
  }
}

function gainFromDb(db: number, soundVolume: number): number {
  const scale = Math.max(0, Math.min(1, soundVolume / 10))
  return 10 ** (db / 20) * scale
}

function scheduleTone(
  ctx: BaseAudioContext,
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  db: number,
  soundVolume: number,
  type: OscillatorType = 'sine'
): void {
  const gainLevel = gainFromDb(db, soundVolume)
  if (gainLevel <= 0) return

  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + durationSec)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainLevel, now + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  Tone.connect(gain, Tone.getDestination())
  osc.onended = () => {
    osc.disconnect()
    gain.disconnect()
  }
  osc.start(now)
  osc.stop(now + durationSec + 0.005)
}

/** Reset rate-limit cooldown (primarily for unit tests). */
export function resetMenuSoundCooldown(): void {
  lastTickAt = -Infinity
}

/** Ultra-subtle crystalline navigation tick (~18ms, -22 dB, 45ms rate limit). */
export function playMenuTick(soundVolume: number): boolean {
  if (soundVolume <= 0) return false
  const now = performance.now()
  if (now - lastTickAt < TICK_COOLDOWN_MS) return false
  const ctx = getRunningContext()
  if (ctx === null) return false
  lastTickAt = now
  scheduleTone(ctx, 880, 920, 0.018, -22, soundVolume, 'sine')
  return true
}

/** Warm confirm blip (C5 -> G5, 45ms, -18 dB). */
export function playMenuSelect(soundVolume: number): boolean {
  if (soundVolume <= 0) return false
  const ctx = getRunningContext()
  if (ctx === null) return false
  scheduleTone(ctx, 523.25, 783.99, 0.045, -18, soundVolume, 'triangle')
  return true
}

/** Soft descending back/cancel tone (G4 -> D4, 45ms, -20 dB). */
export function playMenuBack(soundVolume: number): boolean {
  if (soundVolume <= 0) return false
  const ctx = getRunningContext()
  if (ctx === null) return false
  scheduleTone(ctx, 392.0, 293.66, 0.045, -20, soundVolume, 'triangle')
  return true
}
