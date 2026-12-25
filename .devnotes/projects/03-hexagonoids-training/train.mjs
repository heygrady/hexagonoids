import {
  createReproducer,
  defaultPopulationOptions,
} from '@neat-evolution/evolution'
import { toActivationFunction } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { fastExecutor } from './fast.mjs'
import { fly } from './game.mjs'
// One training run in this thread, for a fixed number of simulated game ticks. The same options and seed give the same run.
import { env as plain, play, examSeeds, summary, mean } from './pilots.mjs'
const D = new URL(
  '../../../packages/hexagonoids-demo/dist/esm',
  import.meta.url
).href
const { algorithmSettings } = await import(`${D}/algorithmSettings.js`)
const { buildEnvironmentOptions } = await import(
  `${D}/buildEnvironmentOptions.js`
)
const { defaultProfile } = await import(`${D}/index.js`)
const envs = { today: plain }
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
const getEnv = async (name = 'today') => {
  if (name === 'hands')
    return { ...plain, createNeatAgent: () => hands(plain.createNeatAgent()) }
  return (envs[name] ??= await import(`./builds/${name}/index.js`))
}
let bank
const getBank = async () =>
  (bank ??= await (await import(`${D}/data/scenarios.js`)).loadScenarioBank())

/** Every input to every output, with weights between -size and size. */
const linkAll = async (population, size, rng) => {
  for (const { genome: g } of population.organismValues())
    for (const from of g.inputs.keys())
      for (const to of g.outputs.keys()) {
        const innovation = await g.state.neat().getConnectInnovation(from, to),
          weight = (rng.gen() - 0.5) * 2 * size
        g.insertLink(
          g.createLink(
            { from, to, weight, innovation },
            g.config.link(),
            g.state.link()
          ),
          true
        )
      }
}
/** Bias on the outputs of the first population, so that a button can be down with nothing in sight. */
const randomBias = (population, size, rng) => {
  for (const { genome } of population.organismValues())
    for (const node of genome.outputs.values())
      node.bias = (rng.gen() - 0.5) * 2 * size
}

// ---- other ways to show the same 90 numbers
/** The nearest four rocks, the closest first, whatever their direction: closeness, direction, how far ahead, and speeds. */
const nearest = (inp, out = new Array(22).fill(0)) => {
  out.fill(0)
  out[0] = inp[0]
  out[1] = inp[1]
  const list = []
  for (let b = 2; b < 66; b += 4)
    if (inp[b] !== 0 || inp[b + 1] !== 0) list.push(b)
  list.sort((p, q) => inp[q] - inp[p])
  for (let k = 0; k < 4 && k < list.length; k++) {
    const b = list[k],
      o = 2 + k * 5
    out[o] = inp[b]
    out[o + 1] = inp[b + 1]
    out[o + 2] = Math.cos(Math.PI * inp[b + 1])
    out[o + 3] = inp[b + 2]
    out[o + 4] = inp[b + 3]
  }
  return out
}
/** Rocks only: the last 24 numbers, the ship's own bullets, are left out. */
const noBullets = (inp) => inp.slice(0, 66)
export const layouts = {
  nearest: { inputs: 22, map: nearest },
  'no bullets': { inputs: 66, map: noBullets },
}
export const wrap = (o, x) => {
  const l = layouts[o.layout]
  return l ? { forward: (i) => x.forward(l.map(i)) } : x
}
/** A flat map for HyperNEAT: left to right is the direction, bottom to top is the kind of number. The outputs have left on the left. */
const flat = () => {
  const p = [
    [-0.1, -1],
    [0.1, -1],
  ]
  for (let c = 0; c < 8; c++)
    for (let k = 0; k < 2; k++)
      for (let f = 0; f < 4; f++)
        p.push([(c - 3.5) / 4, -0.8 + 0.2 * (f * 2 + k)])
  for (let n = 0; n < 6; n++)
    for (let f = 0; f < 4; f++) p.push([(n - 2.5) / 3, 0.85 + 0.04 * f])
  return p
}
const maps = {
  flat: {
    inputConfig: flat(),
    outputConfig: [
      [0, 1],
      [0, -1],
      [-1, 0],
      [1, 0],
    ],
  },
}

export const createPopulation = async (o, seed) => {
  const s = algorithmSettings(o.algorithm ?? 'NEAT'),
    rng = createRNG(seed)
  const config = { ...s.config, neat: { ...s.config.neat, ...o.neat } }
  const population = s.algorithm.createPopulation(
    createReproducer,
    {
      environment: {
        description: { inputs: layouts[o.layout]?.inputs ?? 90, outputs: 4 },
      },
    },
    config,
    {
      ...defaultPopulationOptions,
      ...o.pop,
      populationSize: o.population ?? 100,
    },
    structuredClone({
      ...s.algorithm.defaultOptions,
      ...s.genomeOptions,
      ...maps[o.map],
      ...o.genome,
    })
  )
  if (o.start === 'full')
    await linkAll(population, o.startWeight ?? 1, rng.derive('links'))
  if (o.startBias) randomBias(population, o.startBias, rng.derive('bias'))
  const mutations = rng.derive('initial-mutations')
  for (
    let i = 0;
    i < (o.initialMutations ?? (o.start === 'full' ? 0 : 100));
    i++
  )
    await population.mutate(mutations.derive(`round:${i}`))
  return { population, rng, algorithm: s.algorithm }
}

// ---- scores: each returns the fitness of every agent, and adds the ticks that it used to `use`
export const scores = {
  // Today's score, with the default profile. Every agent of a generation plays the same games, as in GenerationSeedSchedule.
  today: async (o, E) => {
    const profile = { ...defaultProfile.config, ...o.profile },
      E1 = E.createEnvironment(
        buildEnvironmentOptions(profile, await getBank())
      )
    return (agents, g, use, seed) =>
      agents.map((x) => {
        let n = 0
        const f = E1.evaluate(
          {
            forward: (i) => {
              n++
              return x.forward(i)
            },
          },
          { rng: createRNG(`${seed}:g${g + 1}:s0`) }
        )
        use(n)
        return f
      })
  },
  // Points in games of at most `limit` ticks. lives: 0 stops at the first crash.
  points: async (o, E) => (agents, g, use, seed) => {
    const seeds = Array.from(
      { length: o.games ?? 4 },
      (_, i) => `${seed}:g${g}:${i}`
    )
    return agents.map((x) =>
      mean(
        seeds.map((s) => {
          const r = fly(E.createNeatAgent(), x, s, {
            limit: o.limit ?? 2048,
            lives: o.lives,
          })
          use(r.ticks)
          return r.points
        })
      )
    )
  },
}
export const addScore = (name, f) => {
  scores[name] = f
}
export { getEnv, getBank }

export const exam = (E, forward, n = 100, from = 0) =>
  summary(
    play(
      { agent: () => E.createNeatAgent(), executor: { forward } },
      examSeeds(n, from)
    )
  )

/** When to look how good the best agent is, in ticks: at o.at, or at o.points moments spread over the run. */
export const marks = (o, budget) =>
  o.at
    ? [...o.at]
    : Array.from(
        { length: o.points ?? 6 },
        (_, i) => (i * budget) / (o.points ?? 6)
      )

export const train = async (o, seed, keep) => {
  const started = performance.now(),
    E = await getEnv(o.env),
    { population, rng, algorithm } = await createPopulation(o, seed)
  const score = await scores[o.score ?? 'today']({ ...o }, E),
    budget = o.budget ?? 30e6,
    at = marks(o, budget),
    book = o.heroes
      ? (await import('./heroes.mjs')).heroBook(score, seed)
      : undefined
  let ticks = 0,
    g = 0,
    best,
    examTime = 0
  const rows = []
  for (; ; g++) {
    if (g > 0)
      await population.evolve(
        rng.derive(`generation:${g - 1}`).derive('reproduction')
      )
    const organisms = [...population.organismValues()],
      agents = organisms.map((x) =>
        wrap(
          o,
          fastExecutor(
            algorithm.createPhenotype(x.genome),
            toActivationFunction,
            o.rawInputs
          )
        )
      )
    o.onAgents?.(agents, g)
    const fitness = await score(
      agents,
      g,
      (n) => {
        ticks += n
      },
      seed,
      organisms
    )
    await book?.update(agents, fitness, g)
    let top = 0
    organisms.forEach((x, i) => {
      x.fitness = fitness[i]
      if (fitness[i] > fitness[top]) top = i
    })
    if (!best || fitness[top] > best.fitness)
      best = {
        fitness: fitness[top],
        g,
        forward: agents[top].forward,
        genome: organisms[top].genome,
      }
    const done = ticks >= budget || g + 1 >= (o.generations ?? 1e9)
    if (ticks >= at[0] || done) {
      while (ticks >= at[0]) at.shift()
      const t = performance.now(),
        e = exam(E, agents[top].forward, done || o.at ? 100 : 30),
        q = organisms[top].genome
      examTime += performance.now() - t
      rows.push({
        g,
        ticks,
        train: (performance.now() - started - examTime) / 1000,
        fitness: fitness[top],
        meanFitness: mean(fitness),
        points: e.points,
        seconds: e.seconds,
        links: q.links.size,
        hidden: q.hiddenNodes.size,
        species: population.species.size,
      })
      if (done) {
        const b = o.at || best.g === g ? e : exam(E, best.forward, 100)
        keep?.({ genome: q, algorithm, organisms })
        // The ten best of the last generation play 20 more whole games. Who wins that is less of a lucky one.
        const ten = fitness
            .map((x, i) => [x, i])
            .sort((a, b) => b[0] - a[0])
            .slice(0, 10)
            .map(([, i]) => agents[i]),
          again = ten.map((x) => exam(E, x.forward, 20, 70000).points),
          rematch = exam(
            E,
            ten[again.indexOf(Math.max(...again))].forward,
            100
          ).points
        return {
          ...e,
          ...(book ? { heroes: book.report(E) } : {}),
          rematch,
          fitness: fitness[top],
          best: b.points,
          bestG: best.g,
          generations: g + 1,
          trainTicks: ticks,
          links: q.links.size,
          hidden: q.hiddenNodes.size,
          wall: (performance.now() - started) / 1000,
          rows,
        }
      }
    }
  }
}
