import { RADIUS } from '../engine/constants.js'
import { createWorld, type World } from '../engine/world.js'

interface Body {
  name: string
  /** The radius of its globe. */
  radius: number
}

/**
 * The worlds that one can play on, the smallest first. This is the only table of their names and sizes.
 *
 * It is a solar system of our own, with hints of the real one: Ultima is like Pluto, Pale like the Moon, Brim like Io, Cinder like
 * Mercury, Amber like Titan, Rust like Mars, Haze like Venus, Home like Earth, Deep like Neptune, Halo like Saturn and Magnus
 * like Jupiter.
 */
export const WORLDS = {
  ultima: { name: 'Ultima', radius: 2.2 },
  pale: { name: 'Pale', radius: 2.6 },
  brim: { name: 'Brim', radius: 2.7 },
  cinder: { name: 'Cinder', radius: 3.1 },
  amber: { name: 'Amber', radius: 3.2 },
  rust: { name: 'Rust', radius: 3.6 },
  haze: { name: 'Haze', radius: 4.9 },
  home: { name: 'Home', radius: RADIUS },
  deep: { name: 'Deep', radius: 7 },
  halo: { name: 'Halo', radius: 8.7 },
  magnus: { name: 'Magnus', radius: 9.1 },
} as const satisfies Record<string, Body>

export type WorldId = keyof typeof WORLDS

export const isWorldId = (value: unknown): value is WorldId =>
  typeof value === 'string' && Object.hasOwn(WORLDS, value)

export const worldOf = (id: WorldId): World =>
  createWorld(id, WORLDS[id].radius)
