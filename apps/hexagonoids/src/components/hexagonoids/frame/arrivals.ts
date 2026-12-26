/**
 * How things come in and go where one can see it: with the camera far away, or as an overseer. They grow and shrink, so
 * that nothing is there or gone from one picture to the next. In the normal view of Play and of the arena, all of this
 * happens off screen.
 */

import { ROCK_LARGE_SIZE, type RockState } from '@heygrady/hexagonoids-engine'
import { easeCubicOut } from 'd3-ease'

/** How long it takes to come in or to go, in milliseconds. */
export const ARRIVAL_MS = 400

/** The share of its size that a thing has, so long after it came in. */
export const grownAfter = (milliseconds: number): number =>
  easeCubicOut(Math.max(0, Math.min(1, milliseconds / ARRIVAL_MS)))

/**
 * Notes which rocks the engine brings in and takes away. Large ones come in. The pieces of a rock that was hit are there
 * at once.
 */
export function createRockArrivals() {
  /** The rocks of the last picture, and when they came in. Undefined before the first picture of a game. */
  let known: Map<string, { rock: RockState; since: number }> | undefined
  const leaving = new Map<string, RockState>()
  const leftAt = new Map<string, number>()

  return {
    /** Rocks that are no longer in the game, and still in the picture. */
    leaving: leaving as ReadonlyMap<string, RockState>,
    /** Forget all of them, for another game. */
    clear(): void {
      known = undefined
      leaving.clear()
      leftAt.clear()
    },
    /** A rock was hit. It is gone at once. */
    hit(id: string): void {
      known?.delete(id)
    },
    /** Compare the rocks with those of the last picture. Call it once for each. */
    look(rocks: ReadonlyMap<string, RockState>, now: number): void {
      for (const [id, { rock }] of known ?? []) {
        if (rocks.has(id)) continue
        known?.delete(id)
        leaving.set(id, rock)
        leftAt.set(id, now)
      }
      for (const [id, since] of leftAt) {
        if (now - since < ARRIVAL_MS) continue
        leaving.delete(id)
        leftAt.delete(id)
      }
      const isStart = known === undefined
      known ??= new Map()
      for (const rock of rocks.values()) {
        if (known.has(rock.id)) continue
        const comesIn = !isStart && rock.size === ROCK_LARGE_SIZE
        const since = comesIn ? now : Number.NEGATIVE_INFINITY
        known.set(rock.id, { rock, since })
      }
    },
    /** The share of its size that a rock has. */
    sizeOf(id: string, now: number): number {
      const gone = leftAt.get(id)
      if (gone !== undefined) return 1 - grownAfter(now - gone)
      const since = known?.get(id)?.since
      return since === undefined ? 1 : grownAfter(now - since)
    },
  }
}
