export {
  DEFAULT_TRAINING_METHOD,
  SUPPORTED_ALGORITHMS,
} from './algorithmSettings.js'
export { createTraining, type TrainingOptions } from './createTraining.js'
export {
  type AdaptiveGamesOptions,
  createWorldSchedule,
  DEFAULT_ADAPTIVE_GAMES,
  DEFAULT_HALL_OF_FAME,
  gamesForGeneration,
  type HallOfFameOptions,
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
  pruneChampionLinks,
  type PruneLinksOptions,
  withLinkWeights,
  type WorldEvaluationTask,
} from './polish.js'
