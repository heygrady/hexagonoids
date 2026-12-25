import { createObservationFrameBuffer } from '../encoding/collectObservations.js'
import { decodeOutputs } from '../encoding/decodeOutputs.js'
import { encodeGameState } from '../encoding/encodeGameState.js'
import type { ObservationFrame } from '../encoding/observationTypes.js'
import type { AgentFn } from './types.js'
import {
  MEMORY_INPUT_BUFFER,
  MEMORY_OBSERVATION_BUFFER,
  MEMORY_SEEN_ROCKS,
} from './types.js'

interface NeatMemory {
  seenRocks: Set<string>
  inputBuffer: number[]
  observationBuffer: ObservationFrame
}

function getMemory(memory: Record<string, unknown>): NeatMemory {
  if (memory[MEMORY_SEEN_ROCKS] == null) {
    memory[MEMORY_SEEN_ROCKS] = new Set<string>()
  }
  if (memory[MEMORY_INPUT_BUFFER] == null) {
    memory[MEMORY_INPUT_BUFFER] = []
  }
  if (memory[MEMORY_OBSERVATION_BUFFER] == null) {
    memory[MEMORY_OBSERVATION_BUFFER] = createObservationFrameBuffer()
  }
  return memory as unknown as NeatMemory
}

/**
 * NEAT agent: encodes game state, runs executor, decodes outputs.
 * Requires `context.executor` to be set.
 *
 * 1. Encode game state → 90 numbers, see `docs/encoding.md`
 * 2. Execute neural network → 4 numbers
 * 3. Decode outputs → which buttons are down
 */
export function createNeatAgent(): AgentFn {
  return (state, playerId, context) => {
    if (context.executor == null) {
      throw new Error('neatAgent requires an executor in AgentContext')
    }
    if (context.spatialQueries == null) {
      throw new Error('neatAgent requires spatialQueries in AgentContext')
    }

    const mem = getMemory(context.memory)

    const inputs = encodeGameState(
      state,
      playerId,
      mem.inputBuffer,
      mem.observationBuffer,
      context.spatialQueries,
      mem.seenRocks
    )
    if (mem.inputBuffer !== inputs) {
      mem.inputBuffer = inputs
      context.memory[MEMORY_INPUT_BUFFER] = inputs
    }
    const outputs = context.executor.forward(inputs)
    return decodeOutputs(outputs)
  }
}

export const neatAgent: AgentFn = createNeatAgent()
