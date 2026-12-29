import {
  ARENA_KILL_VALUE,
  closenessOn,
  type EngineHooks,
  type Pilot,
} from '@heygrady/hexagonoids-engine'

import type { PilotGame } from '../agents/createNetworkPilot.js'
import {
  WasmSimulation,
  type WasmSimulationSnapshot,
} from '../native/wasmSimulation.js'

/**
 * A ship that hits a rock or is shot down by an enemy bullet two seconds later, with the rocks and ships around it.
 * The other ships are there too, because a pilot that hunts one forgets the rocks and incoming fire.
 */
export interface CloseCall {
  playerId: string
  snapshot: WasmSimulationSnapshot
}

/** How long before a crash it begins, in milliseconds. A rule-based pilot still gets away then, 24 times in 25. */
const BEFORE_CRASH = 2000
/** Milliseconds between two copies of the world. */
const COPY_PERIOD = 500
/** Who still flies after so many milliseconds got away. */
const LASTS = 3000
/** At most this many shots in an aiming moment to count as a clean hit. */
const MAX_AIM_SHOTS = 2
/** Rocks this near to the ship belong to it: 30 degrees on Home, as far as an agent sees them. */
const SURROUNDINGS = Math.PI / 6

/** 0 = off, 1 = ship, 2 = rock, 3 = ship or rock. */
export type AimMode = 0 | 1 | 2 | 3

export function matchesAimMode(aimMode: AimMode, isShip: boolean): boolean {
  if (aimMode === 1) return isShip
  if (aimMode === 2) return !isShip
  if (aimMode === 3) return true
  return false
}

/** Remembers the last two seconds of a world, to go back to the moment before a crash. */
export function createLookBack(sim: WasmSimulation) {
  const copies: Array<{
    now: number
    snapshot: WasmSimulationSnapshot
    ships: Map<string, { playerId: string; x: number; y: number; z: number }>
  }> = []
  const nearby = closenessOn(sim.state.world, SURROUNDINGS)
  return {
    /** Call it before each step. */
    look: (): void => {
      const last = copies.at(-1)?.now ?? Number.NEGATIVE_INFINITY
      if (sim.state.now - last < COPY_PERIOD) return
      // The first one is as old as it should be, or up to one period older.
      while (
        (copies[1]?.now ?? sim.state.now) <=
        sim.state.now - BEFORE_CRASH
      ) {
        const old = copies.shift()
        old?.snapshot.handle.dispose()
      }
      const ships = new Map<
        string,
        { playerId: string; x: number; y: number; z: number }
      >()
      for (const [id, ship] of sim.state.ships) {
        ships.set(id, {
          playerId: ship.playerId,
          x: ship.x,
          y: ship.y,
          z: ship.z,
        })
      }
      copies.push({
        now: sim.state.now,
        snapshot: sim.snapshot(),
        ships,
      })
    },
    /** The moment before this ship hit a rock or enemy bullet. Undefined for one that had only just come in. */
    beforeCrash: (shipId: string): CloseCall | undefined => {
      const [copy] = copies
      const ship = copy?.ships.get(shipId)
      if (copy === undefined || ship === undefined) return undefined
      const filtered = copy.snapshot.handle.clone()
      filtered.filterRocksNear(ship.x, ship.y, ship.z, nearby)
      return {
        playerId: ship.playerId,
        snapshot: {
          ...copy.snapshot,
          handle: filtered,
        },
      }
    },
    /** Release all retained WASM snapshot handles. */
    dispose: (): void => {
      for (const copy of copies) copy.snapshot.handle.dispose()
      copies.length = 0
    },
  }
}

/** Whether a pilot gets out of the way of the rocks. The other ships fly on without a key. */
export function getsAway(
  createPilot: (game: PilotGame) => Pilot,
  { playerId, snapshot }: CloseCall,
  dtMs: number
): boolean {
  const sim = WasmSimulation.fromSnapshot(snapshot)
  try {
    const pilot = createPilot(sim)
    for (let time = 0; time < LASTS; time += dtMs) {
      const player = sim.state.players.get(playerId)
      if (!player?.alive) break
      const pressed = pilot.fly(sim.state, playerId)
      sim.tick({ [playerId]: pressed }, dtMs)
    }
    return sim.state.players.get(playerId)?.alive === true
  } finally {
    sim.dispose()
  }
}

/** Whether a pilot lands a goal-relevant hit cleanly (within `MAX_AIM_SHOTS`) while staying alive. */
export function hitsTarget(
  createPilot: (game: PilotGame) => Pilot,
  { playerId, snapshot }: CloseCall,
  aimMode: AimMode,
  dtMs: number
): boolean {
  const sim = WasmSimulation.fromSnapshot(snapshot)
  try {
    const pilot = createPilot(sim)
    const player = sim.state.players.get(playerId)
    const initialShip = sim.state.ships.get(player?.shipId ?? '')
    let lastFiredAt = initialShip?.firedAt
    let shotsFired = 0
    let hit = false
    const hooks: EngineHooks = {
      onScoreChanged: (id, _score, points) => {
        if (
          id === playerId &&
          matchesAimMode(aimMode, points === ARENA_KILL_VALUE)
        ) {
          hit = true
        }
      },
    }
    for (
      let time = 0;
      time < LASTS && shotsFired <= MAX_AIM_SHOTS;
      time += dtMs
    ) {
      const curPlayer = sim.state.players.get(playerId)
      if (!curPlayer?.alive) break
      const pressed = pilot.fly(sim.state, playerId)
      sim.tick({ [playerId]: pressed }, dtMs, hooks)
      const ship = sim.state.ships.get(
        sim.state.players.get(playerId)?.shipId ?? ''
      )
      if (ship?.firedAt !== undefined && ship.firedAt !== lastFiredAt) {
        shotsFired++
        lastFiredAt = ship.firedAt
      }
      if (
        hit &&
        sim.state.players.get(playerId)?.alive === true &&
        shotsFired <= MAX_AIM_SHOTS
      ) {
        return true
      }
    }
    return false
  } finally {
    sim.dispose()
  }
}
