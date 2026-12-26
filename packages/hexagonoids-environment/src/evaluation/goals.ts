import type { GameMetrics } from './simulateGame.js'

/** What a pilot is trained for. All of it is in points of the game. */
export interface Goal {
  /** How many other ships there are. With 0 it flies in Play, and with more in the arena. */
  others: number
  /** What a point for a rock is worth. */
  rock: number
  /** What a point for a ship is worth. */
  ship: number
  /**
   * Points for each second that the ship moves. This is the dial for how hard the pilot is to beat. With less, it hunts
   * more and dies sooner. With much, it hunts less and less the longer it trains, because staying alive pays better.
   */
  second: number
  /** Hits count in full only in a flight of at least so many seconds. */
  lasts: number
}

export const GOALS = {
  /** Shoots down ships. Rocks count a little, because at first an agent hardly ever hits a ship. */
  hunter: { others: 2, rock: 0.1, ship: 1, second: 30, lasts: 30 },
  /** Shoots rocks, alone. */
  miner: { others: 0, rock: 1, ship: 0, second: 0, lasts: 60 },
  /** Plays for the score of the arena, where a ship is worth as much as 20 large rocks. */
  generalist: { others: 2, rock: 1, ship: 1, second: 60, lasts: 30 },
} as const satisfies Record<string, Goal>

export type GoalName = keyof typeof GOALS

export const GOAL_NAMES = Object.keys(GOALS) as GoalName[]

/** From this share of a flight in motion on, all hits count in full. */
const FULL_TRAVEL = 0.6
/** From this share of the top speed on, a hit counts in full. */
const FULL_SPEED = 0.2
/** From this share of shots that hit on, all hits count in full. */
const FULL_AIM = 0.3

/**
 * The score of a flight. Flying in a natural way is a part of every goal: hits count in full only when the ship moves, most
 * of the time and at the hit itself, when the pilot aims and when it takes care of its ship. Without these, a gun that turns
 * on the spot and never stops firing is the best agent, or one that flies straight at everything.
 */
export function scoreFlight(goal: Goal, flight: GameMetrics): number {
  let points = 0
  for (const hit of flight.hits) {
    points += hit.points * goal[hit.what] * Math.min(1, hit.speed / FULL_SPEED)
  }
  const aim = flight.hits.length / Math.max(1, flight.shotsFired)
  const travel = flight.timeMoving / Math.max(1, flight.timeAlive)
  const care =
    goal.lasts > 0 ? Math.min(1, flight.timeAlive / 1000 / goal.lasts) : 1
  return (
    points *
      Math.min(1, travel / FULL_TRAVEL) *
      Math.min(1, aim / FULL_AIM) *
      care +
    (goal.second * flight.timeMoving) / 1000
  )
}
