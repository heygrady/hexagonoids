import type { PlayerInputState } from '@heygrady/hexagonoids-engine'

import { decodeOutputs } from '../encoding/decodeOutputs.js'
import { encodeGameState } from '../encoding/encodeGameState.js'
import type { AgentFn } from './types.js'

/**
 * Milliseconds between two decisions: ten a second. It is a little less than 100, so that three steps of 33 ms
 * and six frames of a 60 Hz screen both make one.
 */
export const DECISION_PERIOD = 95

/** How well a pilot handles its ship, whatever its network wants. */
export interface Hands {
  /** Milliseconds between two shots, at least. */
  shotPause: number
  /** How far off its aim at a ship can be, to either side, in radians. Rocks are easier. */
  aimError: number
}

/**
 * The hands of every agent, in training and in the game. With a faster trigger or a better aim, four of them shoot down a
 * person every few seconds.
 */
export const PILOT_HANDS: Hands = {
  shotPause: 560,
  aimError: (80 / 180) * Math.PI,
}

/** Milliseconds that a pilot's aim is off in the same way. */
const AIM_PERIOD = 600

/** What an agent remembers during a game. */
interface NeatMemory {
  inputs: number[]
  shipId: string | null
  decidesAt: number
  firesAt: number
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
    aimsOff: 0,
    aimsAgainAt: Number.NEGATIVE_INFINITY,
    pressed: noKeys(),
    next: noKeys(),
  } satisfies NeatMemory
  return memory[MEMORY_KEY] as NeatMemory
}

/**
 * Lets a network fly, with hands about as slow as a person's. `context.executor` is the network.
 *
 * Ten times a second it looks at the game (30 numbers, see `docs/encoding.md`) and decides which keys should be
 * down. The keys follow one decision later, 100 to 165 ms after the look. Training, observe mode and the arena all
 * use this, so an agent flies with the hands that it learned with.
 */
export function createNeatAgent({
  shotPause,
  aimError,
}: Hands = PILOT_HANDS): AgentFn {
  return (state, playerId, context) => {
    const { executor, spatialQueries } = context
    if (executor == null) {
      throw new Error('neatAgent requires an executor in AgentContext')
    }
    if (spatialQueries == null) {
      throw new Error('neatAgent requires spatialQueries in AgentContext')
    }

    const memory = getMemory(context.memory)
    const shipId = state.players.get(playerId)?.shipId ?? null
    if (shipId !== memory.shipId) {
      // A new ship: let go of all keys, and look at once.
      memory.shipId = shipId
      memory.decidesAt = state.now
      memory.pressed = noKeys()
      memory.next = noKeys()
    }
    if (shipId === null || state.now < memory.decidesAt) return memory.pressed

    memory.decidesAt = state.now + DECISION_PERIOD
    memory.pressed = memory.next
    if (aimError > 0 && state.now >= memory.aimsAgainAt) {
      memory.aimsOff = (context.rng.gen() - context.rng.gen()) * aimError
      memory.aimsAgainAt = state.now + AIM_PERIOD
    }
    memory.inputs = encodeGameState(
      state,
      playerId,
      spatialQueries,
      memory.inputs,
      memory.aimsOff
    )
    memory.next = decodeOutputs(executor.forward(memory.inputs))
    if (memory.next.fire) {
      if (state.now < memory.firesAt) memory.next.fire = false
      else memory.firesAt = state.now + shotPause
    }
    return memory.pressed
  }
}

export const neatAgent: AgentFn = createNeatAgent()
