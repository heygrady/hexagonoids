import type { BurstFuel } from '@heygrady/hexagonoids-engine'

import type { GameMetrics } from './flightRecorder.js'

/** What a pilot is trained for. All of it is in points of the game. */
export interface Goal {
  /** What a point for a rock is worth. */
  rock: number
  /** What a point for a ship is worth. */
  ship: number
  /** Which kills replenish burst reserve for this goal. Defaults to `'both'`. */
  burstFuel?: BurstFuel
  /** Whether a network loses points in close calls, see `scoreTogether`. */
  closeCalls: boolean
  /** Whether a network loses points in shared aiming moments, see `scoreTogether`. */
  aimMoments?: boolean
}

export const GOALS = {
  /** Shoots down ships. Full rock points give early generations a steady gradient before they learn to lead ships. */
  hunter: {
    rock: 1,
    ship: 2,
    burstFuel: 'ships',
    closeCalls: true,
    aimMoments: false,
  },
  /** Shoots rocks and dodges them, with half credit for ships to stay competitive in high-density arenas. */
  miner: {
    rock: 1,
    ship: 0.5,
    burstFuel: 'rocks',
    closeCalls: true,
    aimMoments: false,
  },
  /** Plays for the scoreboard of the arena, where a ship is worth as much as 20 large rocks. */
  generalist: {
    rock: 1,
    ship: 1,
    burstFuel: 'both',
    closeCalls: true,
    aimMoments: false,
  },
} as const satisfies Record<string, Goal>

export type GoalName = keyof typeof GOALS

export const GOAL_NAMES = Object.keys(GOALS) as GoalName[]

/** From this share of a flight in motion on, all hits count in full. */
const FULL_TRAVEL = 0.4
/** From this share of the top speed on, a hit counts in full. */
const FULL_SPEED = 0.1
/** From so many seconds on, all hits of a flight count in full. */
const FULL_TIME = 90

/**
 * The score of a flight: points, and nothing else. A pilot gets less of them than the game gives when it stands still
 * or crashes early. It never gets more, and never anything for time. Firing discipline is enforced by Burst Reserve
 * in the engine rather than an aim penalty here. `docs/goals.md` has the reason for each part.
 */
export function scoreFlight(goal: Goal, flight: GameMetrics): number {
  let points = 0
  for (const hit of flight.hits) {
    points += hit.points * goal[hit.what] * Math.min(1, hit.speed / FULL_SPEED)
  }
  const travel = flight.timeMoving / Math.max(1, flight.timeAlive)
  return (
    points *
    Math.min(1, travel / FULL_TRAVEL) *
    Math.min(1, flight.timeAlive / 1000 / FULL_TIME)
  )
}
