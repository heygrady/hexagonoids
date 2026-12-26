import {
  copyGame,
  type EngineInstance,
  type GameCopy,
  type GameState,
  setOpponents,
  startFromCopy,
  startOverseer,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'

export interface WorldChoices {
  /** How many pilots live there. */
  ships: number
  /** How much rock there is, counted in large ones. */
  rocks: number
}

/**
 * The world that the overseer flies through. There is one, from the first visit until the page closes. It stands still while
 * the player is somewhere else, and then goes on from the same moment.
 */
export function createLivingWorld() {
  let copy: GameCopy | undefined

  return {
    /** Go on in the world, or start it. More ships and rocks come in while it goes on. */
    enter: (
      state: GameState,
      { ships, rocks }: WorldChoices,
      rng: EngineInstance['rng']
    ): void => {
      if (copy === undefined) {
        startOverseer(state, DEFAULT_PLAYER_ID, ships, rng, rocks)
        return
      }
      startFromCopy(state, copy)
      setOpponents(state, ships)
      state.globeRocks = rocks
    },
    /** Remember the world as it is now, if this is it. Call it before another game takes its place. */
    leave: (state: GameState): void => {
      if (state.mode === 'overseer') copy = copyGame(state)
    },
  }
}
