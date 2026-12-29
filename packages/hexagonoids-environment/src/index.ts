// Agents
export { doNothingAgent } from './agents/doNothingAgent.js'
export { createHeroPilot } from './agents/createHeroPilot.js'
export {
  createNetworkPilot,
  type PilotGame,
} from './agents/createNetworkPilot.js'
export {
  createNeatAgent,
  DECISION_PERIOD,
  type Hands,
  neatAgent,
  PILOT_HANDS,
} from './agents/neatAgent.js'
export { randomAgent } from './agents/randomAgent.js'
export type { AgentContext, AgentFn } from './agents/types.js'
// Encoding
export { decodeOutputs } from './encoding/decodeOutputs.js'
export { encodeGameState } from './encoding/encodeGameState.js'
export {
  DIRECTION_COUNT,
  INPUT_COUNT,
  INPUTS,
  OUTPUT_COUNT,
} from './encoding/layout.js'
// Games
export type { GameMetrics, Hit } from './evaluation/flightRecorder.js'
export { type CloseCall, getsAway } from './evaluation/dodging.js'
export {
  type CreatePilot,
  DEFAULT_WORLD,
  flyTogether,
  scoreTogether,
  scoreTogetherBatch,
  type WorldConfig,
} from './evaluation/flyTogether.js'
export {
  GOAL_NAMES,
  type Goal,
  type GoalName,
  GOALS,
  scoreFlight,
} from './evaluation/goals.js'
export {
  type InterceptSolution,
  runTimeTrialExam,
  solveIntercept,
  TIME_TRIAL_SPECS,
  type TimeTrialExamResult,
  type TimeTrialResult,
  type TimeTrialSpec,
  type Vec3Like,
} from './evaluation/timeTrialExam.js'
export { type PilotRating, ratePilot } from './evaluation/pilotRating.js'
export {
  DEFAULT_SIMULATION,
  flyForGoal,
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
// Native / WASM acceleration (browser-safe; graceful JS fallback without Rust)
export type {
  AcceleratedArenaRunner,
  FlyTogetherAcceleratedResult,
  PackedPhenotype,
} from './native/packedPhenotype.js'
export { getPackedPhenotype } from './native/packedPhenotype.js'
export {
  getAcceleratedRunner,
  setAcceleratedRunner,
  tryAutoLoadNodeRunner,
} from './native/registry.js'
export { createWasmRunner, createWasmRunnerSync } from './native/wasmRunner.js'
