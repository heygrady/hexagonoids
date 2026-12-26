// One training run in this thread. It lasts for `budget` simulated game ticks, and then the same options and seed give the
// same run. Or it lasts for `seconds` of this thread's computing time, to compare methods that need more time for a tick.
import { readdirSync, readFileSync } from 'node:fs'
import {
  createReproducer,
  defaultPopulationOptions,
} from '@neat-evolution/evolution'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { toActivationFunction } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { fastExecutor } from './fast.mjs'
import { fly, STEP, sumUp } from './flight.mjs'
import { inputPositions, outputPositions } from './layout.mjs'
import { engine, env, mean, network } from './pilots.mjs'

/**
 * The goal of a flight, all in points. The name of one of the game's goals means exactly that one, see `goals.ts`. To try
 * another: `kill` and `rock` weigh what is hit. `motion` is the share of it that counts in full
 * only while the ship flies at least `cruise`, a share of the top speed. `shot` is the price of a shot. `aim` is the share
 * that counts in full only when at least `aimAt` of the shots hit. `second` is the pay for each second in
 * motion. With `live`, a flight counts in full only when it lasts that many seconds,
 * and with `travel` only when the ship moves for that share of it. The rest says where it flies: see
 * `flight.mjs`.
 */
const goalOf = ({
  others = 0,
  seconds = others > 0 ? 180 : 600,
  kill = 1,
  rock = 1,
  motion = 0,
  cruise = 0.2,
  shot = 0,
  aim = 0,
  aimAt = 0.5,
  live = 0,
  travel = 0,
  second = 0,
} = {}) => ({
  others,
  seconds,
  shot,
  aim,
  aimAt,
  live,
  travel,
  second,
  worth: (delta, speed) =>
    delta *
    (delta === engine.ARENA_KILL_VALUE ? kill : rock) *
    (1 - motion + motion * Math.min(1, speed / cruise)),
})

const createPopulation = async (o, seed) => {
  const algorithm = algorithms[o.algorithm ?? 'NEAT'],
    rng = createRNG(seed)
  const population = algorithm.createPopulation(
    createReproducer,
    { environment: { description: { inputs: env.INPUT_COUNT, outputs: 4 } } },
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

/** A button is pressed above 0.5. With `button` in the options, above that number. */
const pressedAbove = (button, executor) =>
  button === undefined
    ? executor
    : {
        forward: (inputs) =>
          Array.from(executor.forward(inputs), (x) =>
            x < button
              ? (0.5 * x) / button
              : 0.5 + (0.5 * (x - button)) / (1 - button)
          ),
      }

/** How many other ships a pilot trains with. */
export const othersOf = ({ goal }) => (env.GOALS[goal] ?? goal)?.others ?? 0

/** A network as a pilot, with the hands of the options. Without `hands` it has those of the game. */
export const pilot = (o, executor) =>
  network(executor, o.hands && { shotPause: 0, aimError: 0, ...o.hands })

/** The score of one flight. */
const flight = (o, executor, seed, use) => {
  if (typeof o.goal === 'string') {
    const goal = env.GOALS[o.goal],
      metrics = env.simulateGame(
        env.createNeatAgent(),
        { others: goal.others, spareShips: 0, maxTicks: 18000 },
        seed,
        executor
      )
    use(metrics.elapsedTicks)
    return env.scoreFlight(goal, metrics)
  }
  const goal = goalOf(o.goal),
    r = fly(pilot(o, executor), seed, goal)
  use(r.ticks)
  const hits = Math.min(1, r.hits / Math.max(1, r.shots) / goal.aimAt)
  const lived = goal.live
    ? Math.min(1, (r.frames * STEP) / 1000 / goal.live)
    : 1
  const travelled = goal.travel
    ? Math.min(1, r.moving / Math.max(1, r.frames) / goal.travel)
    : 1
  return (
    r.worth * (1 - goal.aim + goal.aim * hits) * lived * travelled +
    (goal.second * r.moving * STEP) / 1000 -
    goal.shot * r.shots
  )
}
/** Average of `games` flights, the same ones for every network of a generation. */
export const score = (o, networks, g, seed, use) => {
  const games = o.games ?? 8
  return networks.map((x) =>
    mean(
      Array.from({ length: games }, (_, i) =>
        flight(o, x, `${seed}:g${g}:${i}`, use)
      )
    )
  )
}
export const ranked = (fitness) =>
  fitness
    .map((x, i) => [x, i])
    .sort((a, b) => b[0] - a[0])
    .map(([, i]) => i)

/** Flights that training never sees, with the same kind of world, or with `examWith` other ships. The pilot comes back after a crash until the time is up. */
export const exam = (o, executor, n = 60, from = 100000) =>
  sumUp(
    Array.from({ length: n }, (_, i) =>
      fly(pilot(o, executor), `exam-${from + i}`, {
        others: o.examWith ?? othersOf(o),
        seconds: 180,
        lives: true,
      })
    )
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
        pressedAbove(
          o.button,
          fastExecutor(
            algorithm.createPhenotype(x.genome),
            toActivationFunction
          )
        )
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
      e = exam(o, networks[order[0]], done ? 60 : 20),
      // The list of heroes is the ten best of the last generation.
      heroes = order
        .slice(0, 10)
        .map((i) => exam(o, networks[i], done ? 10 : 3, 200000).points)
    examTime += computing() - t
    rows.push({
      g,
      ticks,
      computing: seconds,
      fitness: fitness[order[0]],
      meanFitness: mean(fitness),
      points: e.points,
      heroes: mean(heroes),
      life: e.life,
      moving: e.moving,
      hits: e.hits,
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
      chosenBy: exam(o, networks[order[0]], 10, 300000).points,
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

/** The champions of a finished condition, as networks that fly, with the options they were trained with. */
export const load = async (experiment, condition) => {
  const at = (p) => new URL(p, import.meta.url),
    spec = JSON.parse(readFileSync(at('experiments.json'), 'utf8'))[experiment],
    o = { ...spec.common, ...spec.conditions[condition] },
    start = `${condition.replace(/[^a-z0-9]+/gi, '-')}-`,
    files = readdirSync(at(`out/${experiment}/`)).filter(
      (f) => f.startsWith(start) && /^\d+\.json$/.test(f.slice(start.length))
    )
  const { population, algorithm } = await createPopulation(o, 'load')
  const [{ genome }] = population.organismValues()
  return files.map((f) => {
    const saved = JSON.parse(readFileSync(at(`out/${experiment}/${f}`), 'utf8'))
    const champion = algorithm.createGenome(
      genome.config,
      algorithm.createState(),
      genome.genomeOptions,
      genome.initConfig,
      saved
    )
    return Object.assign(
      pressedAbove(
        o.button,
        fastExecutor(algorithm.createPhenotype(champion), toActivationFunction)
      ),
      { seed: +f.slice(start.length, -5), o }
    )
  })
}
