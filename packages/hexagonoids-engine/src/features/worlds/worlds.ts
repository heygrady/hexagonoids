import { RADIUS } from '../engine/constants.js'
import { createWorld, type World } from '../engine/world.js'

interface Body {
  name: string
  /** Its real radius. */
  kilometres: number
  /** The radius of its globe in the game. */
  radius: number
}

/**
 * The worlds that one can play on, the smallest first.
 *
 * Jupiter is 59 times as wide as Pluto, and nobody could play on both. So the real sizes are pressed together. What is smaller
 * than Earth has the square root of its real size next to Earth, and what is larger the fourth root. Which one is larger than
 * which stays true.
 */
export const WORLDS = {
  pluto: { name: 'Pluto', kilometres: 1188, radius: 2.2 },
  moon: { name: 'Moon', kilometres: 1737, radius: 2.6 },
  io: { name: 'Io', kilometres: 1822, radius: 2.7 },
  mercury: { name: 'Mercury', kilometres: 2440, radius: 3.1 },
  titan: { name: 'Titan', kilometres: 2575, radius: 3.2 },
  mars: { name: 'Mars', kilometres: 3390, radius: 3.6 },
  venus: { name: 'Venus', kilometres: 6052, radius: 4.9 },
  earth: { name: 'Earth', kilometres: 6371, radius: RADIUS },
  neptune: { name: 'Neptune', kilometres: 24_622, radius: 7 },
  saturn: { name: 'Saturn', kilometres: 58_232, radius: 8.7 },
  jupiter: { name: 'Jupiter', kilometres: 69_911, radius: 9.1 },
} as const satisfies Record<string, Body>

export type WorldId = keyof typeof WORLDS

export const isWorldId = (value: unknown): value is WorldId =>
  typeof value === 'string' && Object.hasOwn(WORLDS, value)

export const worldOf = (id: WorldId): World =>
  createWorld(id, WORLDS[id].radius)
