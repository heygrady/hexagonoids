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
  FIRE_COOLDOWN,
} from './constants.js'

/**
 * Number of rapid `FIRE_COOLDOWN` shots allowed per burst before a pause.
 * `0` means unlimited spray (human > 60%). Bots are capped at 5 shots and never spray freely.
 */
export function burstShotLimit(burst: number, opponent = false): number {
  if (opponent) {
    if (burst > 0.7) return 5
    if (burst > 0.45) return 3
    if (burst > 0.2) return 2
    return 1
  }
  if (burst > 0.6) return 0
  if (burst > 0.4) return 3
  if (burst > 0.2) return 2
  return 1
}

/**
 * Pause duration (ms) after a burst completes at the given burst reserve (0..1).
 */
export function burstPauseMs(burst: number, opponent = false): number {
  if (opponent) {
    if (burst > 0.7) return BOT_BURST_PAUSE_Q4
    if (burst > 0.45) return BOT_BURST_PAUSE_Q3
    if (burst > 0.2) return BOT_BURST_PAUSE_Q2
    if (burst > 0) return BOT_BURST_PAUSE_Q1
    return BOT_BURST_PAUSE_EMPTY
  }
  if (burst > 0.6) return FIRE_COOLDOWN
  if (burst > 0.4) return BURST_PAUSE_Q3
  if (burst > 0.2) return BURST_PAUSE_Q2
  if (burst > 0) return BURST_PAUSE_Q1
  return BURST_PAUSE_EMPTY
}
