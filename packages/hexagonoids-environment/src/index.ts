// Agents
export { doNothingAgent } from './agents/doNothingAgent.js'
export { createNeatAgent, neatAgent } from './agents/neatAgent.js'
export { randomAgent } from './agents/randomAgent.js'
export type { AgentContext, AgentFn } from './agents/types.js'
// Encoding
export { collectObservations } from './encoding/collectObservations.js'
export { decodeOutputs } from './encoding/decodeOutputs.js'
export { encodeGameState } from './encoding/encodeGameState.js'
export {
  BULLET_SLOTS,
  CONE_COUNT,
  FEATURES_PER_BULLET,
  FEATURES_PER_CONE,
  FEATURES_PER_ROCK,
  GLOBAL_FEATURES,
  INPUT_COUNT,
  OUTPUT_COUNT,
  ROCKS_PER_CONE,
} from './encoding/encodingPresets.js'
// Games
export {
  DEFAULT_SIMULATION,
  type GameMetrics,
  type SimulationConfig,
  simulateGame,
} from './evaluation/simulateGame.js'
// Environment
export { createEnvironment } from './createEnvironment.js'
export {
  DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG,
  HexagonoidsEnvironment,
  type HexagonoidsEnvironmentConfig,
} from './HexagonoidsEnvironment.js'
