import { describe, expect, it } from 'vite-plus/test'
import {
  BOT_BURST_PAUSE_EMPTY,
  BOT_BURST_PAUSE_Q1,
  BOT_BURST_PAUSE_Q2,
  BOT_BURST_PAUSE_Q3,
  BOT_BURST_PAUSE_Q4,
  BURST_PAUSE_EMPTY,
  BURST_PAUSE_Q1,
  BURST_PAUSE_Q2,
  BURST_PAUSE_Q3,
  burstPauseMs,
  burstShotLimit,
  FIRE_COOLDOWN,
} from '../../src/index.js'

describe('burst reserve profile helpers', () => {
  it('returns the expected human (60/40/20%) and bot (70/45/20%, max 5-shot) shot limits and pauses', () => {
    // Human profile
    expect(burstShotLimit(1, false)).toBe(0)
    expect(burstShotLimit(0.61, false)).toBe(0)
    expect(burstShotLimit(0.6, false)).toBe(3)
    expect(burstShotLimit(0.41, false)).toBe(3)
    expect(burstShotLimit(0.4, false)).toBe(2)
    expect(burstShotLimit(0.21, false)).toBe(2)
    expect(burstShotLimit(0.2, false)).toBe(1)
    expect(burstShotLimit(0, false)).toBe(1)

    expect(burstPauseMs(1, false)).toBe(FIRE_COOLDOWN)
    expect(burstPauseMs(0.61, false)).toBe(FIRE_COOLDOWN)
    expect(burstPauseMs(0.6, false)).toBe(BURST_PAUSE_Q3)
    expect(burstPauseMs(0.41, false)).toBe(BURST_PAUSE_Q3)
    expect(burstPauseMs(0.4, false)).toBe(BURST_PAUSE_Q2)
    expect(burstPauseMs(0.21, false)).toBe(BURST_PAUSE_Q2)
    expect(burstPauseMs(0.2, false)).toBe(BURST_PAUSE_Q1)
    expect(burstPauseMs(0.01, false)).toBe(BURST_PAUSE_Q1)
    expect(burstPauseMs(0, false)).toBe(BURST_PAUSE_EMPTY)

    // Bot profile (capped at 5-shot burst, never unlimited spray)
    expect(burstShotLimit(1, true)).toBe(5)
    expect(burstShotLimit(0.71, true)).toBe(5)
    expect(burstShotLimit(0.7, true)).toBe(3)
    expect(burstShotLimit(0.46, true)).toBe(3)
    expect(burstShotLimit(0.45, true)).toBe(2)
    expect(burstShotLimit(0.21, true)).toBe(2)
    expect(burstShotLimit(0.2, true)).toBe(1)
    expect(burstShotLimit(0, true)).toBe(1)

    expect(burstPauseMs(1, true)).toBe(BOT_BURST_PAUSE_Q4)
    expect(burstPauseMs(0.71, true)).toBe(BOT_BURST_PAUSE_Q4)
    expect(burstPauseMs(0.7, true)).toBe(BOT_BURST_PAUSE_Q3)
    expect(burstPauseMs(0.46, true)).toBe(BOT_BURST_PAUSE_Q3)
    expect(burstPauseMs(0.45, true)).toBe(BOT_BURST_PAUSE_Q2)
    expect(burstPauseMs(0.21, true)).toBe(BOT_BURST_PAUSE_Q2)
    expect(burstPauseMs(0.2, true)).toBe(BOT_BURST_PAUSE_Q1)
    expect(burstPauseMs(0.01, true)).toBe(BOT_BURST_PAUSE_Q1)
    expect(burstPauseMs(0, true)).toBe(BOT_BURST_PAUSE_EMPTY)
  })
})
