// The page's options, from packages/tictactoe-demo/src/configDefaults.ts, which the demo does not export
const bounds = { min: -0.1, max: 1 }
export const defaultStrategyOptions = {
  matchPlayerSize: 2,
  individualSeeding: true,
  numSeedTournaments: 25,
  fitnessWeights: {
    seedWeight: 0.4,
    envWeight: 0,
    glickoWeight: 0.6,
    conservativeWeight: 0,
  },
  normalizationRanges: {
    environmentFitness: bounds,
    seedFitness: bounds,
    glickoRating: { min: 800, max: 2100 },
    conservativeRating: { min: 500, max: 2000 },
  },
}
