import { createRNG, type RNG } from '@neat-evolution/utils'
import { type Accessor, createSignal, createStore, flush } from 'solid-js'
import { createGame } from '../engine/createGame.js'
import {
  createManagedSpatialQueries,
  type ManagedSpatialQueries,
} from '../engine/createManagedSpatialQueries.js'
import type { EngineHooks } from '../engine/hooks.js'
import { reseedGame } from '../engine/player/reseedGame.js'
import { step } from '../engine/step.js'
import type { EngineOptions, GameState, PlayerInputs } from '../engine/types.js'

/** Compare two string arrays for equality by value */
function idsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

/** Only update signal if the ID list actually changed */
function syncIds(
  map: Map<string, unknown>,
  setter: (update: (current: string[]) => string[]) => void
): void {
  const next = Array.from(map.keys())
  setter((current) => (idsEqual(current, next) ? current : next))
}

export interface ReactiveEngine extends ManagedSpatialQueries {
  state: GameState
  tick: (inputs: PlayerInputs, dtMs: number) => void
  mutate: (fn: (draft: GameState) => void) => void
  reseed: (seed: string, playerId: string) => void
  rng: RNG
  shipIds: Accessor<string[]>
  rockIds: Accessor<string[]>
  bulletIds: Accessor<string[]>
  playerIds: Accessor<string[]>
}

export function createReactiveEngine(
  options?: EngineOptions,
  hooks?: EngineHooks
): ReactiveEngine {
  const { state: initialState, rng: initialRng } = createGame(options)
  let rng: RNG = initialRng
  const [state, setState] = createStore(initialState)
  const spatialQueries = createManagedSpatialQueries(() => state)

  // SolidJS stores don't track Map mutations, so we maintain
  // separate signals for entity id lists
  const [shipIds, setShipIds] = createSignal([...initialState.ships.keys()])
  const [rockIds, setRockIds] = createSignal([...initialState.rocks.keys()])
  const [bulletIds, setBulletIds] = createSignal([
    ...initialState.bullets.keys(),
  ])
  const [playerIds, setPlayerIds] = createSignal([
    ...initialState.players.keys(),
  ])

  // Only triggers SolidJS subscribers when the ID list actually changed,
  // avoiding unnecessary re-renders on ticks where entity pools are stable.
  function syncPoolSignals(draft: GameState) {
    syncIds(draft.ships, setShipIds)
    syncIds(draft.rocks, setRockIds)
    syncIds(draft.bullets, setBulletIds)
    syncIds(draft.players, setPlayerIds)
  }

  /**
   * Change the state and make the change visible at once: callers read the
   * state and the id lists right after, and the rest of the frame draws them.
   * Solid would otherwise wait for the next microtask. Call it from a frame
   * callback or an event handler: Solid does not allow a write from a
   * component, a memo or an effect's compute.
   */
  function update(change: (draft: GameState) => void) {
    setState((draft) => {
      change(draft)
      syncPoolSignals(draft)
    })
    spatialQueries.invalidateSpatialIndex()
    flush()
  }

  function tick(inputs: PlayerInputs, dtMs: number) {
    update((draft) => {
      step(draft, inputs, dtMs, rng, hooks, spatialQueries)
    })
  }

  /**
   * Apply arbitrary state mutations outside the tick loop (e.g. startPlayer,
   * spawnRock). Always use engine action functions inside the callback —
   * avoid direct Map manipulation, which bypasses setter guards, EngineHooks,
   * and entity invariants.
   */
  function mutate(fn: (draft: GameState) => void) {
    update(fn)
  }

  /**
   * Replace the RNG with a new seed and reset all game state.
   * Used by record mode to cycle through benchmark seeds without
   * re-mounting the Babylon scene.
   */
  function reseed(seed: string, playerId: string) {
    rng = createRNG(seed)
    update((draft) => {
      reseedGame(draft, playerId, rng)
    })
  }

  const engine: ReactiveEngine = {
    state,
    tick,
    mutate,
    reseed,
    get rng() {
      return rng
    },
    shipIds,
    rockIds,
    bulletIds,
    playerIds,
    ...spatialQueries,
  }

  return engine
}
