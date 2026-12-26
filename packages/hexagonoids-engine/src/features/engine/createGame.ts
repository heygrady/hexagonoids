import { createRNG, type RNG } from '@neat-evolution/utils'

import {
  createManagedSpatialQueries,
  type ManagedSpatialQueries,
} from './createManagedSpatialQueries.js'
import { defaultGameState } from './defaults.js'
import type { EngineHooks } from './hooks.js'
import { reseedGame } from './player/reseedGame.js'
import { landShots, step } from './step.js'
import type { EngineOptions, GameState, PlayerInputs } from './types.js'

export interface EngineInstance extends ManagedSpatialQueries {
  state: GameState
  /** `reseed` replaces it. Read it when you need it, and do not keep it. */
  readonly rng: RNG
  tick: (inputs: PlayerInputs, dtMs: number, hooks?: EngineHooks) => void
  /** After a crash that ends the game, let the shots still in the air land and score. For training. */
  landShots: (dtMs: number, hooks?: EngineHooks) => void
  mutate: (fn: (state: GameState) => void) => void
  /** Clear everything and start a player, with other random numbers. The clock and the ids start at zero. */
  reseed: (seed: string, playerId: string) => void
}

export function createGame(options?: EngineOptions): EngineInstance {
  let rng = createRNG(options?.seed)
  const state: GameState = {
    ...defaultGameState,
    ships: new Map(),
    rocks: new Map(),
    bullets: new Map(),
    players: new Map(),
    mode: options?.mode ?? 'single',
    useFastThrust: options?.useFastThrust ?? true,
  }
  const spatialQueries = createManagedSpatialQueries(() => state)

  return {
    state,
    get rng() {
      return rng
    },
    tick(inputs, dtMs, hooks = options?.hooks): void {
      step(state, inputs, dtMs, rng, hooks, spatialQueries)
      spatialQueries.invalidateSpatialIndex()
    },
    landShots(dtMs, hooks = options?.hooks): void {
      landShots(state, dtMs, rng, hooks, spatialQueries)
      spatialQueries.invalidateSpatialIndex()
    },
    mutate(fn): void {
      fn(state)
      spatialQueries.invalidateSpatialIndex()
    },
    reseed(seed, playerId): void {
      rng = createRNG(seed)
      reseedGame(state, playerId, rng)
      spatialQueries.invalidateSpatialIndex()
    },
    ...spatialQueries,
  }
}
