// One training run in this thread. It lasts for `budget` simulated game ticks, and then the same options and seed give the
// same run. Or it lasts for `seconds` of this thread's computing time, to compare methods that need more time for a tick.
import {
  createReproducer,
  defaultPopulationOptions,
} from '@neat-evolution/evolution'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { toActivationFunction } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { fastExecutor } from './fast.mjs'
import { fly } from './game.mjs'
import { inputPositions, outputPositions } from './layout.mjs'
import { env, examSeeds, mean, play, summary } from './pilots.mjs'

/** Hands: decides ten times a second, and the keys follow 100 to 165 ms later, about as late as the arena's rule-based pilot. */
export const hands = (agent, hold = 3) => {
  const none = { left: false, right: false, thrust: false, fire: false }
  let t = 0,
    now = none,
    next = none
  return (state, id, c) => {
    if (t++ % hold === 0) {
      now = next
      next = agent(state, id, c)
    }
    return now
  }
}
export const newAgent = (o) =>
  o.hands ? hands(env.createNeatAgent()) : env.createNeatAgent()

const createPopulation = async (o, seed) => {
  const algorithm = algorithms[o.algorithm ?? 'NEAT'],
    rng = createRNG(seed)
  const population = algorithm.createPopulation(
    createReproducer,
    { environment: { description: { inputs: 90, outputs: 4 } } },
    { neat: o.neat, ...o.config },
    {
      ...defaultPopulationOptions,
      ...o.pop,
      populationSize: o.population ?? 100,
    },
    structuredClone({
      ...algorithm.defaultOptions,
      ...(o.algorithm === 'CPPN'
        ? { standaloneOutputActivation: 'Sigmoid' }
        : { outputActivation: 'Sigmoid' }),
      ...(o.map && {
        inputConfig: inputPositions,
        outputConfig: outputPositions,
      }),
      ...o.genome,
    })
  )
  await population.start(rng.derive('start'))
  return { population, rng, algorithm }
}

/** The score: points until the first crash, or `lives` crashes more. Other options say how a flight counts. */
const flight = (o, network, seed, use) => {
  const r = fly(newAgent(o), network, seed, { lives: o.lives ?? 0 })
  use(r.ticks)
  return (o.moving ? r.moving : r.points) - (o.shot ?? 0) * r.shots
}
/**
 * Average of `games` flights, the same ones for every network of a generation. With `again`, the
 * best `again.best` then fly `again.games` more, and all of a network's flights count. With `share`, a
 * game is worth one point, for all networks with at least half of its best result together.
 */
export const score = (o, networks, g, seed, use) => {
  const games = o.games ?? 8,
    seeds = (n, from = 0) =>
      Array.from({ length: n }, (_, i) => `${seed}:g${g}:${from + i}`),
    results = networks.map((x) =>
      seeds(games).map((name) => flight(o, x, name, use))
    ),
    sum = (a) => a.reduce((s, x) => s + x, 0)
  if (o.share) {
    const did = seeds(games).map((_, k) => {
      const bar = Math.max(1, ...results.map((r) => r[k])) / 2,
        well = results.map((r) => r[k] >= bar)
      return { well, many: Math.max(1, well.filter(Boolean).length) }
    })
    return results.map((_, i) =>
      sum(did.map((d) => (d.well[i] ? 1 / d.many : 0)))
    )
  }
  const sums = results.map(sum),
    fitness = sums.map((x) => x / games)
  if (o.again)
    for (const i of ranked(fitness).slice(0, o.again.best))
      fitness[i] =
        seeds(o.again.games, games).reduce(
          (s, name) => s + flight(o, networks[i], name, use),
          sums[i]
        ) /
        (games + o.again.games)
  return fitness
}
export const ranked = (fitness) =>
  fitness
    .map((x, i) => [x, i])
    .sort((a, b) => b[0] - a[0])
    .map(([, i]) => i)

export const exam = (o, network, n = 100, from = 100000) =>
  summary(
    play({ agent: () => newAgent(o), executor: network }, examSeeds(n, from))
  )

/** When to look how good the best agent is, in the unit of the budget. */
export const marks = (o, budget) => [
  ...(o.at ?? Array.from({ length: 6 }, (_, i) => (i * budget) / 6)),
  Number.POSITIVE_INFINITY,
]

export const train = async (o, seed, keep) => {
  const started = performance.now(),
    { population, rng, algorithm } = await createPopulation(o, seed),
    budget = o.seconds ?? o.budget ?? 30e6,
    at = marks(o, budget),
    rows = [],
    computing = () => {
      const { user, system } = process.threadCpuUsage()
      return (user + system) / 1e6
    },
    first = computing()
  let ticks = 0,
    examTime = 0
  for (let g = 0; ; g++) {
    if (g > 0)
      await population.evolve(
        rng.derive(`generation:${g - 1}`).derive('reproduction')
      )
    const organisms = [...population.organismValues()],
      networks = organisms.map((x) =>
        fastExecutor(algorithm.createPhenotype(x.genome), toActivationFunction)
      ),
      fitness = score(o, networks, g, seed, (n) => {
        ticks += n
      }),
      order = ranked(fitness)
    organisms.forEach((x, i) => {
      x.fitness = fitness[i]
    })
    const seconds = computing() - first - examTime,
      spent = o.seconds ? seconds : ticks,
      done = spent >= budget
    if (spent < at[0] && !done) continue
    while (spent >= at[0]) at.shift()
    const t = computing(),
      best = organisms[order[0]].genome,
      e = exam(o, networks[order[0]], done ? 100 : 50),
      // The list of heroes is the ten best of the last generation.
      heroes = order
        .slice(0, 10)
        .map((i) => exam(o, networks[i], done ? 20 : 5, 200000).points)
    examTime += computing() - t
    rows.push({
      g,
      ticks,
      computing: seconds,
      fitness: fitness[order[0]],
      meanFitness: mean(fitness),
      points: e.points,
      heroes: mean(heroes),
      seconds: e.seconds,
      links: best.links.size,
      hidden: best.hiddenNodes.size,
      species: population.species.size,
    })
    if (!done) continue
    keep?.({ genome: best })
    return {
      ...e,
      heroes: mean(heroes),
      weakest: Math.min(...heroes),
      // Games to choose between populations, that the exam does not have.
      chosenBy: exam(o, networks[order[0]], 20, 300000).points,
      fitness: fitness[order[0]],
      generations: g + 1,
      trainTicks: ticks,
      links: best.links.size,
      hidden: best.hiddenNodes.size,
      wall: (performance.now() - started) / 1000,
      rows,
    }
  }
}
