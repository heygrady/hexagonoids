// node luck.mjs [--times 16] <run> ...
// How much of a training score is luck? A saved population is scored many times, each time in new worlds, as in training. Printed is
// how much networks really differ, how much one score is off, and how good the parents are that such a score picks.
import { readFileSync } from 'node:fs'

import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { createExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { useBuild, VARIANTS } from './variants.mjs'

const words = process.argv.slice(2)
const i = words.indexOf('--times')
const times = i < 0 ? 16 : Number(words.splice(i, 2)[1])
useBuild('lessons')
const { env, mean } = await import('../../03-hexagonoids-training/pilots.mjs')

const { NEAT } = algorithms
const load = ({ config, genomeOptions, initConfig }, factoryOptions) =>
  createExecutor(
    NEAT.createPhenotype(
      NEAT.createGenome(
        NEAT.createConfig(config),
        NEAT.createState(),
        genomeOptions,
        initConfig,
        factoryOptions
      )
    )
  )
const variance = (list) => {
  const m = mean(list)
  return mean(list.map((x) => (x - m) ** 2)) * (list.length / (list.length - 1))
}

for (const run of words) {
  const [variant, goal] = run.split('-')
  const { checkpoint } = JSON.parse(
    readFileSync(new URL(`../out/${run}.json`, import.meta.url), 'utf8')
  )
  const { population, champion } = checkpoint
  const organisms = population.factoryOptions.species.flatMap(
    ([, species]) => species.organisms
  )
  const networks = organisms.map(({ genome }) =>
    load({ ...champion.genome, config: population.config }, genome)
  )
  const { rounds = 2 } = VARIANTS[variant]?.options ?? {}
  /** One generation's scores: two rounds in worlds of 20 networks. */
  const score = (time) => {
    const sums = networks.map(() => 0)
    for (let round = 0; round < rounds; round++) {
      const rng = createRNG(`luck-${time}-${round}`)
      const order = networks
        .map((_, k) => [rng.gen(), k])
        .toSorted((a, b) => a[0] - b[0])
      for (let from = 0; from < order.length; from += 20) {
        const group = order.slice(from, from + 20).map(([, k]) => k)
        env
          .scoreTogether(
            group.map((k) => networks[k]),
            env.GOALS[goal],
            4,
            `luck-${time}-${round}-${from}`
          )
          .forEach((x, j) => {
            sums[group[j]] += x / rounds
          })
      }
    }
    return sums
  }
  const scores = Array.from({ length: times }, (_, time) => score(time))
  const of = networks.map((_, k) => scores.map((list) => list[k]))
  const average = mean(scores.flat())
  const off = mean(of.map(variance))
  const real = Math.max(0, variance(of.map(mean)) - off / times)
  // The 20 best by one score, judged by the other times.
  const gain = mean(
    scores.map((list, time) => {
      const best = list
        .map((x, k) => [x, k])
        .toSorted((a, b) => b[0] - a[0])
        .slice(0, 20)
      return mean(
        best.map(([, k]) => mean(of[k].filter((_, other) => other !== time)))
      )
    })
  )
  const part = (x) => `${((100 * x) / average).toFixed(0)}%`
  console.log(
    `${run} g${checkpoint.generation}: average ${average.toFixed(0)}, networks differ by ${part(Math.sqrt(real))}, one score is off by ${part(Math.sqrt(off))}, so ${((100 * real) / (real + off)).toFixed(0)}% of the difference is real. The 20 picked are ${part(gain - average)} better than all`
  )
}
