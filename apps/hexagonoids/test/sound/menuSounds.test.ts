import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  state: 'running' as AudioContextState,
  muted: false,
  createdOsc: 0,
  connectedToDestination: 0,
}))

const fakeRawContext = {
  get state() {
    return mocks.state
  },
  currentTime: 0,
  destination: {},
  createOscillator: () => {
    mocks.createdOsc++
    return {
      type: 'sine',
      frequency: {
        cancelScheduledValues: vi.fn(),
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    }
  },
  createGain: () => ({
    gain: {
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  }),
}

vi.mock('tone', () => ({
  connect: () => {
    mocks.connectedToDestination++
  },
  getDestination: () => ({
    get mute() {
      return mocks.muted
    },
  }),
  getContext: () => ({
    rawContext: fakeRawContext,
  }),
}))

import {
  playMapHover,
  playMenuBack,
  playMenuSelect,
  playMenuTick,
  resetMenuSoundCooldown,
} from '../../src/components/hexagonoids/sound/menuSounds'

beforeEach(() => {
  mocks.state = 'running'
  mocks.muted = false
  mocks.createdOsc = 0
  mocks.connectedToDestination = 0
  resetMenuSoundCooldown()
})

describe('menuSounds', () => {
  it('rate-limits rapid navigation ticks, select, back, and map hover', () => {
    expect(playMenuTick(8)).toBe(true)
    expect(playMenuTick(8)).toBe(false)

    expect(playMenuSelect(8)).toBe(true)
    expect(playMenuSelect(8)).toBe(false)

    expect(playMenuBack(8)).toBe(true)
    expect(playMenuBack(8)).toBe(false)

    expect(playMapHover(8, 0.7)).toBe(true)
    expect(playMapHover(8, 0.7)).toBe(false)

    // Zero per-call oscillator churn: single persistent pooled voice reused across all 4 cues!
    expect(mocks.createdOsc).toBe(1)
    expect(mocks.connectedToDestination).toBe(1)
  })

  it('respects mute (soundVolume <= 0) and non-running AudioContext', () => {
    expect(playMenuTick(0)).toBe(false)
    expect(playMenuSelect(0)).toBe(false)
    expect(playMenuBack(0)).toBe(false)
    expect(playMapHover(0, 0.5)).toBe(false)
    expect(mocks.createdOsc).toBe(0)

    mocks.state = 'suspended'
    expect(playMenuTick(8)).toBe(false)
    expect(playMenuSelect(8)).toBe(false)
    expect(playMenuBack(8)).toBe(false)
    expect(playMapHover(8, 0.5)).toBe(false)
    expect(mocks.createdOsc).toBe(0)
  })

  it('silences menu sounds when global Tone destination is muted', () => {
    mocks.muted = true
    expect(playMenuTick(8)).toBe(false)
    expect(playMenuSelect(8)).toBe(false)
    expect(playMenuBack(8)).toBe(false)
    expect(playMapHover(8, 0.5)).toBe(false)
    expect(mocks.createdOsc).toBe(0)
  })
})
