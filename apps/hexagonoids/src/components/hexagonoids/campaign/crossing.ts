/**
 * The flight from one world of the campaign to the next. The camera pulls back to the map, goes over to the other world, and then
 * comes down to it. `frame/map.ts` moves the camera. Here is only what comes when.
 */

import { type World, worldOf, type WorldId } from '@heygrady/hexagonoids-engine'

import type { GameFrame } from '../frame/frame'

/** The camera has left the old world after so long, */
const LEAVE_MS = 1300
/** and it is over the next one after so much more, with a moment to read its name. */
const OVER_MS = 2200

export function createCrossing({ map, view }: Pick<GameFrame, 'map' | 'view'>) {
  let goal: World | undefined
  let since = 0

  return {
    /** Whether the camera is on its way. Nobody plays then. */
    get isOn(): boolean {
      return goal !== undefined
    },
    begin(world: WorldId): void {
      goal = worldOf(world)
      since = 0
      view.zoom = 'map'
    },
    /** The player has left the campaign on the way. */
    stop(): void {
      goal = undefined
    },
    /** Call this for each picture. It returns the world when the camera is ready to come down to it. */
    move(milliseconds: number): World | undefined {
      if (goal === undefined) return undefined
      since += milliseconds
      if (since < LEAVE_MS) return undefined
      map.goTo(goal.id)
      if (since < LEAVE_MS + OVER_MS) return undefined
      const there = goal
      goal = undefined
      return there
    },
  }
}
