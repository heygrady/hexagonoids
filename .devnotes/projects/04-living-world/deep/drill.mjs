import { IndependentEvaluationSchedule } from '@neat-evolution/evaluation-schedule'
import {
  championExecutor,
  EvolutionSession,
} from '@neat-evolution/evolution-session'
// node drill.mjs <generations> [seed]
// Can a network learn to get out of the way at all, with what it sees? This trains nothing else: the score is the share of
// moments, two seconds before a crash with a rock, that a network survives. The exam has other moments.
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { collect, env, hits, mean } from './moments.mjs'

const [, , generations, seed = '1'] = process.argv
/** Moments for each network of a generation. */
const LESSONS = 16
const school = collect('school', 1500)
const exam = collect('dodge', 600)
let lesson = 0
const session = new EvolutionSession({
  algorithm: algorithms.NEAT,
  genomeOptions: { outputActivation: 'Sigmoid' },
  seed: `drill-${seed}`,
  environment: {
    description: { inputs: env.INPUT_COUNT, outputs: env.OUTPUT_COUNT },
    isAsync: false,
    evaluate: (executor) => {
      const pilot = (game) => env.createNetworkPilot(executor, game)
      return mean(
        Array.from({ length: LESSONS }, (_, i) => {
          const which = (lesson * LESSONS + i) % school.length
          return +!hits(school[which], pilot, which)
        })
      )
    },
    toFactoryOptions: () => ({}),
  },
  schedule: new IndependentEvaluationSchedule({ seedMode: 'shared' }),
  population: { populationSize: 100 },
  onGeneration: ({ number, champion }) => {
    lesson = number
    if (number % 10 !== 0) return
    const executor = championExecutor(algorithms.NEAT, champion)
    const pilot = (game) => env.createNetworkPilot(executor, game)
    const part = mean(exam.map((moment, i) => +hits(moment, pilot, i)))
    console.log(
      `g${number}: ${(100 * champion.fitness).toFixed(0)}% survived in training, ${(100 * part).toFixed(0)}% hit a rock in the exam`
    )
  },
})
await session.evolve({ generations: Number(generations) })
