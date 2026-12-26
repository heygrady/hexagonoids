import { writeFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'

import { algorithm, championFile } from './championFile.js'
import { Training } from './Training.js'

/** The champion of 100 generations rarely has a hole left. More only makes it rarer. */
const GENERATIONS = 200

const training = new Training({
  algorithm,
  createWorker: () => new Worker(new URL('./train.worker.js', import.meta.url)),
  onGeneration: (generation) => {
    if (generation % 10 === 0) console.log(`Generation ${generation}`)
  },
})

process.once('SIGINT', () => void training.stop())
await training.evolve(GENERATIONS)

writeFileSync(championFile, JSON.stringify(training.champion, null, 2))
console.log(`Saved ${championFile.pathname}`)
