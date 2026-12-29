import {
  copyGame,
  destroyShip,
  type EngineInstance,
  type GameCopy,
  type GameState,
  setOpponents,
  startFromCopy,
  startOverseer,
  type World,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'
import { isWasmEngine } from '../engine/wasmEngine'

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
  const copies = new Map<WorldId, GameCopy>()
  let last = first

  return {
    /** The world where the overseer was last. */
    get last() {
      return last
    },
    /** Go on in the world of the state, or start it. More ships and rocks come in while it goes on. */
    enter: (
      state: GameState,
      { ships, rocks }: WorldChoices,
      rng: EngineInstance['rng'],
      engine?: EngineInstance
    ): void => {
      last = state.world
      if (engine !== undefined && isWasmEngine(engine)) {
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
        return
      }
      const copy = copies.get(last.id)
      if (copy === undefined) {
        startOverseer(state, DEFAULT_PLAYER_ID, ships, rng, rocks)
        // Watch mode has no player ship: the viewer follows the top pilot.
        const viewer = state.players.get(DEFAULT_PLAYER_ID)
        if (viewer !== undefined) {
          if (viewer.shipId !== null) {
            destroyShip(state, viewer.shipId)
            viewer.shipId = null
          }
          viewer.alive = false
          viewer.lives = 0
          viewer.startedAt = null
        }
        return
      }
      startFromCopy(state, copy)
      setOpponents(state, ships)
      state.globeRocks = rocks
    },
    /** Remember the world as it is now, if this is one. Call it before another game takes its place. */
    leave: (state: GameState, engine?: EngineInstance): void => {
      if (state.mode !== 'overseer') return
      if (engine !== undefined && isWasmEngine(engine)) {
        engine.saveWorldCopy(state.world.id)
        return
      }
      copies.set(state.world.id, copyGame(state))
    },
  }
}
