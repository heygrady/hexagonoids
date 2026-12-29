import { DEFAULT_PLAYER_ID } from '../constants'
import { COLONY_IDS } from '../worlds/colonies'
import type { WasmEngineInstance } from './wasmEngine'

/** How much rock drifts over the globe behind the title, counted in large ones. */
const TITLE_ROCKS = 64

/** How many pre-baked hero ships fly in the live arena behind the title and menus. */
export const TITLE_OPPONENTS = 8

/**
 * The live background arena behind the title and the menus. No player ship sits there; `TITLE_OPPONENTS` AI ships fly an
 * endless overseer tournament among the rocks. Pre-baked heroes pilot them on first load until the player has saved
 * populations of their own. Colony origins are assigned directly without advancing the player's league queue.
 */
export function showTitleWorldOnEngine(engine: WasmEngineInstance): void {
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
