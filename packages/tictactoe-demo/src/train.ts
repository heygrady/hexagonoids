import { writeFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'

import { algorithm, championFile } from './championFile.js'
import { createTraining } from './createTraining.js'
import {
  clearObservedRanges,
  handleObservedRangeUpdate,
  readObservedRanges,
} from './utils/normalizationRange.js'

await clearObservedRanges()
const observedRanges = await readObservedRanges()

const session = createTraining({
  algorithm,
  createWorker: () => new Worker(new URL('./train.worker.js', import.meta.url)),
  environment: {
    gauntletOpponents: [
      { opponent: 'minimaxAI', numGames: 5, weight: 1 / 3 },
      { opponent: 'heuristicAI', numGames: 5, weight: 1 / 3 },
      { opponent: 'sleeperAI', numGames: 25, weight: 1 / 3 },
    ],
  },
  strategy: {
    numSeedTournaments: 10,
    onObservedRangeUpdate: (ranges) => {
      handleObservedRangeUpdate(ranges, observedRanges)
    },
  },
  onGeneration: ({ number, champion }, { rating }) => {
    console.log(
      `Generation ${number}: fitness ${champion.fitness.toFixed(4)}, rating ${rating.toFixed(0)}`
    )
  },
})

process.once('SIGINT', () => void session.stop())
const reason = await session.evolve({
  generations: 10_000,
  secondsLimit: 10_800,
  patience: 150,
})

const best = session.checkpoint?.best
if (best != null) {
  writeFileSync(championFile, JSON.stringify(best, null, 2))
  console.log(`Training ended (${reason}). Saved ${championFile.pathname}`)
}
