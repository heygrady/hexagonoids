import { algorithms } from '@neat-evolution/evolution-session/algorithms'
// node children.mjs [--children 24] [--turns 8] <run>@<generation> <recording>#<goal>@<generation> ...
// Does a network have children that are as good as it is? Each champion gets children by mutation alone, with today's settings and
// with others, and they all fly full turns of four ships among eight rule-based pilots, in the same new worlds.
import { createExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { championsUntil, recorded } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : Number(words.splice(i, 2)[1])
}
const count = option('children', 24)
const turns = option('turns', 8)
useBuild('lessons')
const { engine, env, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')
const { momentsOf } = await import('./population.mjs')
const SHIPS = engine.PLAYER_STARTING_LIVES + 1

/** What a child gets. `weights` is how many weights move, on average. */
const WAYS = {
  'as today, a tenth of the weights': {},
  '25 weights': { weights: 25 },
  '8 weights': { weights: 8 },
  'one weight': { weights: 0 },
}

const load = (saved) => {
  const { NEAT } = algorithms
  const { config, genomeOptions, initConfig, factoryOptions } =
    structuredClone(saved)
  return NEAT.createGenome(
    NEAT.createConfig(config),
    NEAT.createState(),
    genomeOptions,
    initConfig,
    factoryOptions
  )
}
const championAt = (word) => {
  const [name, generation] = word.split('@')
  const [file, goal] = name.split('#')
  if (goal === undefined) return championsUntil(name, generation).at(-1)
  return recorded(file)
    .filter((x) => x.goal === goal)
    .filter((x) => x.champion.generation <= Number(generation))
    .toSorted((a, b) => a.champion.generation - b.champion.generation)
    .at(-1)
}
const executorOf = (genome) =>
  createExecutor(algorithms.NEAT.createPhenotype(genome))
const moments = momentsOf('hunter')
const keysOf = (executor) =>
  moments.map((moment) =>
    JSON.stringify(env.decodeOutputs(executor.forward(moment)))
  )
const exam = (executors, each) => {
  const queue = executors.flatMap((executor) =>
    Array(each).fill((game) => env.createNetworkPilot(executor, game))
  )
  const flights = [0, 1, 2].flatMap(
    (i) =>
      live(
        queue.filter((_, k) => k % 3 === i),
        `children-${i}`,
        { residents: Array(8).fill(rule), ships: SHIPS, maxSeconds: 400 }
      ).flights
  )
  const points = flights.map(({ hits }) =>
    hits.reduce((sum, hit) => sum + hit.points, 0)
  )
  const life =
    mean(flights.map((x) => x.timeAlive)) /
    1000 /
    mean(flights.map((x) => x.crashes))
  return `${mean(points).toFixed(0).padStart(6)} ±${(sd(points) / Math.sqrt(points.length)).toFixed(0).padEnd(4)} points ${life.toFixed(0).padStart(3)} s`
}

for (const word of words) {
  const { champion } = championAt(word)
  const parent = load(champion.genome)
  const { size } = parent.links
  console.log(
    `${word.split('/').at(-1)}: generation ${champion.generation}, ${size} links, ${parent.hiddenNodes.size} hidden nodes`
  )
  const own = executorOf(parent)
  const keys = keysOf(own)
  console.log('  itself'.padEnd(36), exam([own], count * turns))
  for (const [name, { weights }] of Object.entries(WAYS)) {
    const neat = {
      ...champion.genome.config.neat,
      mutateLinkWeightProbability: 1,
      ...(weights !== undefined && { mutateLinkWeightShare: weights / size }),
    }
    const saved = { ...champion.genome, config: { neat } }
    const children = []
    for (let i = 0; i < count; i++) {
      const child = load(saved)
      await child.mutate(createRNG(`child-${i}`))
      children.push(executorOf(child))
    }
    const other = mean(
      children.map((child) =>
        mean(keysOf(child).map((x, i) => +(x !== keys[i])))
      )
    )
    console.log(
      `  ${name}`.padEnd(36),
      exam(children, turns),
      `${(100 * other).toFixed(0).padStart(4)}% other keys`
    )
  }
}
