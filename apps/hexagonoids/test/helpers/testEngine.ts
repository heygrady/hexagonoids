import {
  copyGame,
  createGame,
  destroyShip,
  type EngineOptions,
  type GameCopy,
  hasNextRound,
  pointsOf,
  setOpponents,
  startArena,
  startFromCopy,
  startNextGame,
  startNextRound,
  startOverseer,
  startWithCountdown,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import type { WasmEngineInstance } from '../../src/components/hexagonoids/engine/wasmEngine'

/**
 * Test-only shim that satisfies `WasmEngineInstance` on top of the legacy JS engine
 * for UI integration tests that directly mutate `state.players`, `state.rocks`, or call
 * `killPlayer`. Remove once `WasmGameHandle` exposes state-mutation test helpers.
 */
export function createTestEngine(options?: EngineOptions): WasmEngineInstance {
  const base = createGame(options)
  const copies = new Map<WorldId, GameCopy>()

  const engine: WasmEngineInstance = {
    isWasm: true,
    state: base.state,
    get rng() {
      return base.rng
    },
    tick: (inputs, dtMs, hooks) => base.tick(inputs, dtMs, hooks),
    landShots: (dtMs, hooks) => base.landShots(dtMs, hooks),
    mutate: (fn) => base.mutate(fn),
    reseed: (seed, playerId) => base.reseed(seed, playerId),
    startArena: (opponents, rocks) => {
      startArena(base.state, DEFAULT_PLAYER_ID, opponents, base.rng, rocks)
    },
    startOverseer: (globeRocks, opponents) => {
      startOverseer(
        base.state,
        DEFAULT_PLAYER_ID,
        opponents,
        base.rng,
        globeRocks
      )
    },
    setOpponents: (count) => {
      setOpponents(base.state, count)
    },
    startPlayer: (playerId) => {
      const player = base.state.players.get(playerId)
      if (player !== undefined) player.alive = true
    },
    destroyShip: (shipId) => {
      destroyShip(base.state, shipId)
    },
    startNextRound: (playerId, place) => {
      startNextRound(base.state, playerId, place, base.rng)
    },
    startNextGame: (playerId, place) => {
      startNextGame(base.state, playerId, place, base.rng)
    },
    startWithCountdown: (playerId) => {
      startWithCountdown(base.state, playerId)
    },
    hasNextRound: () => hasNextRound(base.state),
    pointsOf: (playerId) => pointsOf(base.state, playerId),
    setMeteredFire: (enabled) => {
      base.state.meteredFire = enabled
    },
    setOpponentLives: (lives) => {
      base.state.opponentLives = lives
    },
    setRockSupply: (enabled) => {
      base.state.rockSupply = enabled
    },
    setWorld: (world) => {
      if (base.state.world.id === world.id) return
      base.state.world = world
      base.state.rocks.clear()
    },
    saveWorldCopy: (worldId) => {
      copies.set(worldId, copyGame(base.state))
    },
    restoreWorldCopy: (worldId) => {
      const copy = copies.get(worldId)
      if (copy === undefined) return false
      startFromCopy(base.state, copy)
      return true
    },
    setPlayerVisibility: (playerId, mode) => {
      const player = base.state.players.get(playerId)
      if (player === undefined) return
      if (mode === 'hidden') {
        base.state.players.delete(playerId)
        return
      }
      if (mode === 'inactive') {
        player.shipId = null
        player.alive = false
        player.lives = 0
        player.startedAt = null
      }
    },
    setPlayerOrigin: (playerId, from) => {
      const player = base.state.players.get(playerId)
      if (player !== undefined) player.from = from
    },
    syncState: () => {},
    dispose: () => {
      copies.clear()
    },
  }

  return engine
}
