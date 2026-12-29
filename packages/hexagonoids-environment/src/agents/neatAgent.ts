import type { PlayerInputState } from '@heygrady/hexagonoids-engine'

import { decodeOutputs } from '../encoding/decodeOutputs.js'
import { encodeGameState } from '../encoding/encodeGameState.js'
import type { AgentFn } from './types.js'

/**
 * Milliseconds between two decisions: 30 ms runs every 33 ms engine tick and every 2nd 16.7 ms
 * 60 Hz frame, matching per-tick steering responsiveness with zero key-hold lag.
 */
export const DECISION_PERIOD = 30

/** Fighter-plane gun heat curve: allows short bursts, then cools down after overheating. */
export interface GunHeat {
  /** Heat added per shot (`>= 1` locks the gun until cooled to `overheatRelease`). */
  heatPerShot: number
  /** Heat dissipated per second. */
  coolPerSec: number
  /** Heat threshold at or below which an overheated gun unlocks. */
  overheatRelease: number
}

/** How well a pilot handles its ship, whatever its network wants. */
export interface Hands {
  /** Milliseconds between two shots, at least. */
  shotPause: number
  /** How far off its aim at a ship can be, to either side, in radians. Rocks are easier. */
  aimError: number
  /** Milliseconds between two network decisions. Defaults to `DECISION_PERIOD` (30 ms). */
  decisionPeriod?: number
  /** Optional gun heat curve for controlled bursts (`pew-pew-pew … cool … pew-pew`). */
  gunHeat?: GunHeat
}

/**
 * The hands of every agent, in training and in the game. The engine's Burst Reserve governs
 * everyone's gun equally, and agents aim without an artificial blindfold.
 */
export const PILOT_HANDS: Hands = {
  shotPause: 0,
  aimError: 0,
}

/** Milliseconds that a pilot's aim is off in the same way. */
const AIM_PERIOD = 600

/** What an agent remembers during a game. */
interface NeatMemory {
  inputs: number[]
  shipId: string | null
  decidesAt: number
  firesAt: number
  gunHeat: number
  overheated: boolean
  lastHeatAt: number
  aimsOff: number
  aimsAgainAt: number
  /** The keys that are down now, and those of the last decision. */
  pressed: PlayerInputState
  next: PlayerInputState
}

const MEMORY_KEY = 'neat'

const noKeys = (): PlayerInputState => ({
  left: false,
  right: false,
  thrust: false,
  fire: false,
})

function getMemory(memory: Record<string, unknown>): NeatMemory {
  memory[MEMORY_KEY] ??= {
    inputs: [],
    shipId: null,
    decidesAt: Number.NEGATIVE_INFINITY,
    firesAt: Number.NEGATIVE_INFINITY,
    gunHeat: 0,
    overheated: false,
    lastHeatAt: 0,
    aimsOff: 0,
    aimsAgainAt: Number.NEGATIVE_INFINITY,
    pressed: noKeys(),
    next: noKeys(),
  } satisfies NeatMemory
  return memory[MEMORY_KEY] as NeatMemory
}

/**
 * Lets a network fly. `context.executor` is the network.
 *
 * Every decision tick (`DECISION_PERIOD` ms) it looks at the game (34 numbers, see `docs/encoding.md`) and
 * applies the decoded keys immediately with no key-hold lag. Training, observe mode and the arena all use
 * this, so an agent flies with the hands that it learned with.
 */
export function createNeatAgent({
  shotPause,
  aimError,
  decisionPeriod = DECISION_PERIOD,
  gunHeat,
}: Hands = PILOT_HANDS): AgentFn {
  return (state, playerId, context) => {
    const { executor } = context
    if (executor == null) {
      throw new Error('neatAgent requires an executor in AgentContext')
    }

    const memory = getMemory(context.memory)
    const shipId = state.players.get(playerId)?.shipId ?? null
    if (shipId !== memory.shipId) {
      // A new ship: reset recurrent memory, let go of all keys, cool the gun, and look at once.
      executor.reset?.()
      memory.shipId = shipId
      memory.decidesAt = state.now
      memory.gunHeat = 0
      memory.overheated = false
      memory.lastHeatAt = state.now
      memory.pressed = noKeys()
      memory.next = noKeys()
    }
    if (shipId === null || state.now < memory.decidesAt) return memory.pressed

    if (gunHeat !== undefined) {
      const elapsedSec = Math.max(0, state.now - memory.lastHeatAt) / 1000
      memory.gunHeat = Math.max(
        0,
        memory.gunHeat - gunHeat.coolPerSec * elapsedSec
      )
      memory.lastHeatAt = state.now
      if (memory.overheated && memory.gunHeat <= gunHeat.overheatRelease) {
        memory.overheated = false
      }
    }

    memory.decidesAt = state.now + decisionPeriod
    if (aimError > 0 && state.now >= memory.aimsAgainAt) {
      memory.aimsOff = (context.rng.gen() - context.rng.gen()) * aimError
      memory.aimsAgainAt = state.now + AIM_PERIOD
    }
    memory.inputs = encodeGameState(
      state,
      playerId,
      memory.inputs,
      memory.aimsOff
    )
    const keys = decodeOutputs(executor.forward(memory.inputs))
    if (keys.fire) {
      if (memory.overheated || state.now < memory.firesAt) {
        keys.fire = false
      } else {
        memory.firesAt = state.now + shotPause
        if (gunHeat !== undefined) {
          memory.gunHeat += gunHeat.heatPerShot
          if (memory.gunHeat >= 1) memory.overheated = true
        }
      }
    }
    memory.pressed = keys
    memory.next = keys
    return memory.pressed
  }
}

export const neatAgent: AgentFn = createNeatAgent()
