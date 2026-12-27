// What a population looks like inside: how large its networks are, and how different they still are.
import { createExecutor } from '@neat-evolution/executor'

import { env, mean, rule } from '../../03-hexagonoids-training/pilots.mjs'

/** Moments from flights of the rule-based pilot, as a network sees them. All networks decide what to do in the same ones. */
export const momentsOf = (goal) => {
  const moments = []
  for (let game = 0; moments.length < 300; game++) {
    let step = 0
    env.simulateGame(
      (state, id, { memory, rng }) => {
        memory.pilot ??= rule({ rng })
        if (step++ % 31 === 0 && moments.length < 300)
          moments.push(env.encodeGameState(state, id))
        return memory.pilot.fly(state, id)
      },
      { others: goal === 'miner' ? 0 : 2, spareShips: 0 },
      `moments-${game}`
    )
  }
  return moments
}

const known = new Map()
/** The keys that a network presses in each of those moments. */
const keysOf = (goal, executor) => {
  if (!known.has(goal)) known.set(goal, momentsOf(goal))
  return known.get(goal).map((moment) => {
    const { thrust, fire, left, right } = env.decodeOutputs(
      executor.forward(moment)
    )
    return thrust + 2 * fire + 4 * left + 8 * right
  })
}

const quantile = (list, part) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length * part)] ?? 0
const round = (x, digits = 3) => Number(x.toFixed(digits))

export const lookAt = (population, algorithm, goal) => {
  const organisms = [...population.organismValues()]
  const genomes = organisms.map(({ genome }) => genome)
  const weights = genomes.flatMap((genome) =>
    [...genome.links.values()].map(({ weight }) => Math.abs(weight))
  )
  const keys = genomes.map((genome) =>
    keysOf(goal, createExecutor(algorithm.createPhenotype(genome)))
  )
  const pairs = Array.from({ length: 200 }, (_, i) => {
    const a = (i * 37) % genomes.length
    return [a, (a + 1 + (i % (genomes.length - 1))) % genomes.length]
  })
  return {
    species: population.species.size,
    hidden: round(mean(genomes.map(({ hiddenNodes }) => hiddenNodes.size)), 1),
    links: round(mean(genomes.map(({ links }) => links.size)), 1),
    weight: round(mean(weights)),
    largest: round(quantile(weights, 0.99)),
    /** How different two networks are, as speciation counts it. */
    distance: round(
      mean(pairs.map(([a, b]) => genomes[a].distance(genomes[b])))
    ),
    /** In what share of the moments two networks press other keys. */
    disagree: round(
      mean(
        pairs.map(([a, b]) =>
          mean(keys[a].map((key, i) => +(key !== keys[b][i])))
        )
      )
    ),
    scores: [0.05, 0.25, 0.5, 0.75, 1 - 1e-9].map((part) =>
      Math.round(
        quantile(
          organisms.map(({ fitness }) => fitness),
          part
        )
      )
    ),
  }
}
