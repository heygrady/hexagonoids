import {
  destroyShip,
  type EngineInstance,
  type GameState,
  startOverseer,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'
import { COLONY_IDS } from '../worlds/colonies'
import { isWasmEngine } from './wasmEngine'

/** How much rock drifts over the globe behind the title, counted in large ones. */
const TITLE_ROCKS = 64

/** How many pre-baked hero ships fly in the live arena behind the title and menus. */
export const TITLE_OPPONENTS = 8

/**
 * The live background arena behind the title and the menus. No player ship sits there; `TITLE_OPPONENTS` AI ships fly an
 * endless overseer tournament among the rocks. Pre-baked heroes pilot them on first load until the player has saved
 * populations of their own. Colony origins are assigned directly without advancing the player's league queue.
 */
export function showTitleWorld(
  state: GameState,
  rng: EngineInstance['rng']
): void {
  const existingRocks =
    state.rocks.size > 0 ? [...state.rocks.entries()] : undefined
  startOverseer(state, DEFAULT_PLAYER_ID, TITLE_OPPONENTS, rng, TITLE_ROCKS)
  // Remove the viewer player entirely so the background stays pure AI-vs-AI with no idle human ship.
  const viewer = state.players.get(DEFAULT_PLAYER_ID)
  if (viewer !== undefined) {
    if (viewer.shipId !== null) destroyShip(state, viewer.shipId)
    state.players.delete(DEFAULT_PLAYER_ID)
  }
  let index = 0
  for (const player of state.players.values()) {
    const colony = COLONY_IDS[index % COLONY_IDS.length]
    if (colony !== undefined) player.from = colony
    index++
  }
  state.endedAt = null
  state.rounds = []
  state.nextRoundAt = null
  state.globeRocks = TITLE_ROCKS
  state.rockGrowth = 0
  if (existingRocks !== undefined) {
    state.rocks.clear()
    for (const [id, rock] of existingRocks) state.rocks.set(id, rock)
  }
}

/** Run `showTitleWorld` on either the Rust WASM engine or the JS engine. */
export function showTitleWorldOnEngine(engine: EngineInstance): void {
  if (!isWasmEngine(engine)) {
    engine.mutate((state) => showTitleWorld(state, engine.rng))
    return
  }
  engine.startOverseer(TITLE_ROCKS, TITLE_OPPONENTS)
  const viewer = engine.state.players.get(DEFAULT_PLAYER_ID)
  if (viewer?.shipId != null) {
    engine.destroyShip(viewer.shipId)
  }
  engine.setPlayerVisibility(DEFAULT_PLAYER_ID, 'hidden')
  let index = 0
  for (const player of engine.state.players.values()) {
    const colony = COLONY_IDS[index % COLONY_IDS.length]
    if (colony !== undefined) engine.setPlayerOrigin(player.id, colony)
    index++
  }
  engine.state.endedAt = null
  engine.state.rounds = []
  engine.state.nextRoundAt = null
  engine.state.globeRocks = TITLE_ROCKS
  engine.state.rockGrowth = 0
}
