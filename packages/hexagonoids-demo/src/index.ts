export {
  DEFAULT_TRAINING_METHOD,
  SUPPORTED_ALGORITHMS,
} from './algorithmSettings.js'
export { createTraining, type TrainingOptions } from './createTraining.js'
export {
  type AdaptiveGamesOptions,
  createWorldSchedule,
  DEFAULT_ADAPTIVE_GAMES,
  gamesForGeneration,
  roundsForGeneration,
  type WorldScheduleOptions,
} from './createWorldSchedule.js'
export {
  buildPolishWorlds,
  type EvaluateWorldFn,
  extractLinkWeights,
  type OptimizerName,
  type OptimizerState,
  type PolishAsyncOptions,
  polishChampion,
  polishChampionAsync,
  type PolishOptions,
  type PolishResult,
  polishStepAsync,
  type PolishStepOptions,
  type PolishStepReport,
  withLinkWeights,
  type WorldEvaluationTask,
} from './polish.js'
