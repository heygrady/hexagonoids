import {
  ARENA_KILL_VALUE,
  closenessOn,
  copyGame,
  createGame,
  type EngineHooks,
  type GameCopy,
  type GameState,
  type Pilot,
  startFromCopy,
} from '@heygrady/hexagonoids-engine'

import type { PilotGame } from '../agents/createNetworkPilot.js'

/**
 * A ship that hits a rock or is shot down by an enemy bullet two seconds later, with the rocks and ships around it.
 * The other ships are there too, because a pilot that hunts one forgets the rocks and incoming fire.
 */
export interface CloseCall {
  playerId: string
  copy: GameCopy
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
export function createLookBack(state: GameState) {
  const copies: GameCopy[] = []
  const nearby = closenessOn(state.world, SURROUNDINGS)
  return {
    /** Call it before each step. */
    look: (): void => {
      const last = copies.at(-1)?.state.now ?? Number.NEGATIVE_INFINITY
      if (state.now - last < COPY_PERIOD) return
      // The first one is as old as it should be, or up to one period older.
      while ((copies[1]?.state.now ?? state.now) <= state.now - BEFORE_CRASH) {
        copies.shift()
      }
      copies.push(copyGame(state))
    },
    /** The moment before this ship hit a rock or enemy bullet. Undefined for one that had only just come in. */
    beforeCrash: (shipId: string): CloseCall | undefined => {
      const [copy] = copies
      const ship = copy?.state.ships.get(shipId)
      if (copy === undefined || ship === undefined) return undefined
      const rocks = [...copy.state.rocks].filter(
        ([, { x, y, z }]) => x * ship.x + y * ship.y + z * ship.z > nearby
      )
      const state = {
        ...copy.state,
        rocks: new Map(rocks),
        // No other rock comes in, and none of these is taken away.
        rockSupply: false,
      }
      return {
        playerId: ship.playerId,
        copy: { state, nextId: copy.nextId },
      }
    },
  }
}

/** Whether a pilot gets out of the way of the rocks. The other ships fly on without a key. */
export function getsAway(
  createPilot: (game: PilotGame) => Pilot,
  { playerId, copy }: CloseCall,
  dtMs: number
): boolean {
  const game = createGame({ seed: 'close-call', useFastThrust: true })
  startFromCopy(game.state, copy)
  const pilot = createPilot(game)
  const player = game.state.players.get(playerId)
  for (let time = 0; time < LASTS && player?.alive; time += dtMs) {
    const pressed = pilot.fly(game.state, playerId)
    game.tick({ [playerId]: pressed }, dtMs)
  }
  return player?.alive === true
}

/** Whether a pilot lands a goal-relevant hit cleanly (within `MAX_AIM_SHOTS`) while staying alive. */
export function hitsTarget(
  createPilot: (game: PilotGame) => Pilot,
  { playerId, copy }: CloseCall,
  aimMode: AimMode,
  dtMs: number
): boolean {
  const game = createGame({ seed: 'aim-moment', useFastThrust: true })
  startFromCopy(game.state, copy)
  const pilot = createPilot(game)
  const player = game.state.players.get(playerId)
  const initialShip = game.state.ships.get(player?.shipId ?? '')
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
    time < LASTS && player?.alive && shotsFired <= MAX_AIM_SHOTS;
    time += dtMs
  ) {
    const pressed = pilot.fly(game.state, playerId)
    game.tick({ [playerId]: pressed }, dtMs, hooks)
    const ship = game.state.ships.get(player.shipId ?? '')
    if (ship?.firedAt !== undefined && ship.firedAt !== lastFiredAt) {
      shotsFired++
      lastFiredAt = ship.firedAt
    }
    if (hit && player.alive && shotsFired <= MAX_AIM_SHOTS) {
      return true
    }
  }
  return false
}
