import { createRNG, type RNG } from '@neat-evolution/utils'

import { defaultGameState } from './defaults.js'
import type { EngineHooks } from './hooks.js'
import { reseedGame } from './player/reseedGame.js'
import { landShots, step } from './step.js'
import type { EngineOptions, GameState, PlayerInputs } from './types.js'
import { EARTH } from './world.js'

export interface EngineInstance {
  state: GameState
  /** `reseed` replaces it. Read it when you need it, and do not keep it. */
  readonly rng: RNG
  tick: (inputs: PlayerInputs, dtMs: number, hooks?: EngineHooks) => void
  /** After a crash that ends the game, let the shots still in the air land and score. For training. */
  landShots: (dtMs: number, hooks?: EngineHooks) => void
  mutate: (fn: (state: GameState) => void) => void
  /** Start again with other random numbers, and a player alone in the arena. The clock and the ids start at zero. */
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
    rounds: [],
    mode: options?.mode ?? 'arena',
    world: options?.world ?? EARTH,
    useFastThrust: options?.useFastThrust ?? true,
  }

  return {
    state,
    get rng() {
      return rng
    },
    tick(inputs, dtMs, hooks = options?.hooks): void {
      step(state, inputs, dtMs, rng, hooks)
    },
    landShots(dtMs, hooks = options?.hooks): void {
      landShots(state, dtMs, rng, hooks)
    },
    mutate(fn): void {
      fn(state)
    },
    reseed(seed, playerId): void {
      rng = createRNG(seed)
      reseedGame(state, playerId, rng)
    },
  }
}
