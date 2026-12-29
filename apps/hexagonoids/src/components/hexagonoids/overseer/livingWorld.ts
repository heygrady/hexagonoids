import type { World } from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'
import type { WasmEngineInstance } from '../engine/wasmEngine'

export interface WorldChoices {
  /** How many pilots live there. */
  ships: number
  /** How much rock there is, counted in large ones. */
  rocks: number
}

/**
 * The worlds that the overseer flies through. Each is there from the first visit until the page closes. It stands still while the
 * player is somewhere else, and then goes on from the same moment.
 */
export function createLivingWorlds(first: World) {
  let last = first

  return {
    /** The world where the overseer was last. */
    get last() {
      return last
    },
    /** Go on in the world of the state, or start it. More ships and rocks come in while it goes on. */
    enter: (
      engine: WasmEngineInstance,
      { ships, rocks }: WorldChoices
    ): void => {
      last = engine.state.world
      if (engine.restoreWorldCopy(last.id)) {
        engine.setOpponents(ships)
        engine.state.globeRocks = rocks
        return
      }
      engine.setWorld(last)
      engine.startOverseer(rocks, ships)
      const viewer = engine.state.players.get(DEFAULT_PLAYER_ID)
      if (viewer?.shipId != null) {
        engine.destroyShip(viewer.shipId)
      }
      engine.setPlayerVisibility(DEFAULT_PLAYER_ID, 'inactive')
    },
    /** Remember the world as it is now, if this is one. Call it before another game takes its place. */
    leave: (engine: WasmEngineInstance): void => {
      if (engine.state.mode !== 'overseer') return
      engine.saveWorldCopy(engine.state.world.id)
    },
  }
}
