import { getNextId, skipIdsBelow } from './generateId.js'
import { Quaternion, Vector3 } from './maths/vectors.js'
import type { GameState, RockState } from './types.js'

/** A game at one moment. It is plain data, so it can go to a worker and come back. */
export interface GameCopy {
  state: GameState
  /** Ids in the copy have a lower number than this. */
  nextId: number
}

type Placed = Pick<RockState, 'orientation' | 'angularVelocity'>

/** Copies the things of one kind. What a worker got has lost its classes, so this makes them again. */
function copyThings<Thing extends Placed>(
  from: Map<string, Thing>,
  to: Map<string, Thing>
): void {
  for (const [id, thing] of from) {
    const { x, y, z, w } = thing.orientation
    const turning = thing.angularVelocity
    to.set(id, {
      ...thing,
      orientation: new Quaternion(x, y, z, w),
      angularVelocity: new Vector3(turning.x, turning.y, turning.z),
    })
  }
}

function copyState(from: GameState): GameState {
  const to: GameState = {
    ...from,
    ships: new Map(),
    rocks: new Map(),
    bullets: new Map(),
    players: new Map(),
    rounds: [...from.rounds],
  }
  copyThings(from.ships, to.ships)
  copyThings(from.rocks, to.rocks)
  copyThings(from.bullets, to.bullets)
  for (const [id, player] of from.players) to.players.set(id, { ...player })
  return to
}

/** Copy a game as it is now. The game goes on, and the copy stays. */
export function copyGame(state: GameState): GameCopy {
  return { state: copyState(state), nextId: getNextId() }
}

/**
 * Go on from a copy, in place of the game that `state` holds. The copy can be used again.
 *
 * A copy has no random numbers. With the same generator (`rng`) and the same keys, each game from one copy is the same game.
 */
export function startFromCopy(state: GameState, copy: GameCopy): void {
  Object.assign(state, copyState(copy.state))
  skipIdsBelow(copy.nextId)
}
