import * as Tone from 'tone'

const COOLDOWN_MS = 45

type MenuCueKind = 'tick' | 'select' | 'back' | 'mapHover'

const lastCueAt: Record<MenuCueKind, number> = {
  tick: -Infinity,
  select: -Infinity,
  back: -Infinity,
  mapHover: -Infinity,
}

interface PooledMenuVoice {
  readonly osc: OscillatorNode
  readonly gain: GainNode
}

/** One persistent zero-churn voice per AudioContext (never re-allocates on click/hover). */
let pooledVoices = new WeakMap<BaseAudioContext, PooledMenuVoice>()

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

function getPooledVoice(ctx: BaseAudioContext): PooledMenuVoice {
  const existing = pooledVoices.get(ctx)
  if (existing !== undefined) return existing
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const now = ctx.currentTime
  osc.type = 'sine'
  osc.frequency.setValueAtTime(880, now)
  gain.gain.setValueAtTime(0.0001, now)
  osc.connect(gain)
  Tone.connect(gain, Tone.getDestination())
  osc.start(now)
  const voice: PooledMenuVoice = { osc, gain }
  pooledVoices.set(ctx, voice)
  return voice
}

function gainFromDb(db: number, soundVolume: number): number {
  const scale = Math.max(0, Math.min(1, soundVolume / 10))
  return 10 ** (db / 20) * scale
}

function triggerPooledTone(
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

  const { osc, gain } = getPooledVoice(ctx)
  const now = ctx.currentTime

  if (typeof osc.frequency.cancelScheduledValues === 'function') {
    osc.frequency.cancelScheduledValues(now)
  }
  if (typeof gain.gain.cancelScheduledValues === 'function') {
    gain.gain.cancelScheduledValues(now)
  }

  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + durationSec)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainLevel, now + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
}

function canFire(
  kind: MenuCueKind,
  soundVolume: number
): BaseAudioContext | null {
  if (soundVolume <= 0) return null
  const now = performance.now()
  if (now - lastCueAt[kind] < COOLDOWN_MS) return null
  const ctx = getRunningContext()
  if (ctx === null) return null
  lastCueAt[kind] = now
  return ctx
}

/** Reset rate-limit cooldowns and pooled voice cache (primarily for unit tests). */
export function resetMenuSoundCooldown(): void {
  lastCueAt.tick = -Infinity
  lastCueAt.select = -Infinity
  lastCueAt.back = -Infinity
  lastCueAt.mapHover = -Infinity
  pooledVoices = new WeakMap<BaseAudioContext, PooledMenuVoice>()
}

/** Ultra-subtle crystalline navigation tick (~18ms, -22 dB, 45ms rate limit). */
export function playMenuTick(soundVolume: number): boolean {
  const ctx = canFire('tick', soundVolume)
  if (ctx === null) return false
  triggerPooledTone(ctx, 880, 920, 0.018, -22, soundVolume, 'sine')
  return true
}

/** Warm confirm blip (C5 -> G5, 45ms, -18 dB, 45ms rate limit). */
export function playMenuSelect(soundVolume: number): boolean {
  const ctx = canFire('select', soundVolume)
  if (ctx === null) return false
  triggerPooledTone(ctx, 523.25, 783.99, 0.045, -18, soundVolume, 'triangle')
  return true
}

/** Soft descending back/cancel tone (G4 -> D4, 45ms, -20 dB, 45ms rate limit). */
export function playMenuBack(soundVolume: number): boolean {
  const ctx = canFire('back', soundVolume)
  if (ctx === null) return false
  triggerPooledTone(ctx, 392.0, 293.66, 0.045, -20, soundVolume, 'triangle')
  return true
}

/**
 * Glassy orbital ping for world-map navigation, pitched by planet `brightness`
 * (`0..1`, mapping cleanly to ~520–1040 Hz with a subtle upward shimmer).
 */
export function playMapHover(soundVolume: number, brightness = 0.5): boolean {
  const ctx = canFire('mapHover', soundVolume)
  if (ctx === null) return false
  const clamped = Math.max(0, Math.min(1, brightness))
  const startHz = 520 + clamped * 520
  triggerPooledTone(
    ctx,
    startHz,
    startHz * 1.06,
    0.038,
    -21,
    soundVolume,
    'sine'
  )
  return true
}
