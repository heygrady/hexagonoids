// node visit.mjs <recording> <goal> <run>                           how good are children of an old and a young pilot?
// node visit.mjs <recording> <goal> <run> <visitors> <variant> <seed>  makes an old population with young visitors, for `train.mjs`
// node visit.mjs <recording> <goal> <run> after <run with visitors>   what is left of each family in it?
// The old population is 100 copies of the last recorded champion, as in `stuck.mjs`. The young ones are the best of a saved run.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { createExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { championsOf, recorded } from './champions.mjs'
import { changed, sealed } from './fork.mjs'
import { useBuild } from './variants.mjs'

useBuild('lessons')
const { engine, env, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')

const [, , recording, goal, run, visitors, variant, seed] = process.argv
const file = (name) => new URL(`../out/${name}.json`, import.meta.url)
const { champion } = recorded(recording)
  .filter((x) => x.goal === goal)
  .toSorted((a, b) => a.champion.generation - b.champion.generation)
  .at(-1)
const old = champion.genome.factoryOptions
const { checkpoint } = JSON.parse(readFileSync(file(run), 'utf8'))
const [[id, species]] = checkpoint.population.factoryOptions.species
const young = species.organisms
  .toSorted((a, b) => b.organismState.fitness - a.organismState.fitness)
  .map(({ genome }) => genome)

if (visitors === 'after') {
  const keysOf = ({ links }) =>
    new Set(links.map(([from, to]) => `${from}:${to}`))
  const ofOld = keysOf(old)
  const ofYoung = new Set(young.slice(0, 10).flatMap((x) => [...keysOf(x)]))
  /** The weights of the links from inputs to outputs, which every network has. */
  const first = ({ links }) =>
    links
      .filter(([from, to]) => from < 2 ** 32 && to >= 2 ** 33)
      .toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
      .slice(0, 120)
      .map(([, , weight]) => weight)
  const a = first(old)
  const all = young.slice(0, 10).map(first)
  const b = a.map((_, i) => mean(all.map((list) => list[i])))
  /** 1 for the weights of the old one, 0 for those of the young ones, and between them for a mixture. */
  const blend = (network) => {
    const w = first(network)
    let up = 0
    let down = 0
    for (const [i, x] of a.entries()) {
      up += (w[i] - b[i]) * (x - b[i])
      down += (x - b[i]) ** 2
    }
    return up / down
  }
  const describe = (network) => {
    const keys = [...keysOf(network)]
    const only = (mine, other) =>
      keys.filter((key) => mine.has(key) && !other.has(key)).length
    return [
      keys.length,
      only(ofOld, ofYoung),
      only(ofYoung, ofOld),
      blend(network),
    ]
  }
  const show = (name, rows) =>
    console.log(
      name.padEnd(16),
      `${mean(rows.map((x) => x[0]))
        .toFixed(0)
        .padStart(5)} links, only in the old ones ${mean(rows.map((x) => x[1]))
        .toFixed(0)
        .padStart(4)}, only in the young ${mean(rows.map((x) => x[2]))
        .toFixed(0)
        .padStart(
          4
        )}, first weights ${(100 * mean(rows.map((x) => x[3]))).toFixed(0).padStart(4)}% old`
    )
  show('an old one', [describe(old)])
  show('the young ones', young.slice(0, 10).map(describe))
  for (const { champion: at } of championsOf(variant))
    show(`champion g${at.generation}`, [describe(at.genome.factoryOptions)])
  const end = JSON.parse(readFileSync(file(variant), 'utf8')).checkpoint
  const everybody = end.population.factoryOptions.species
    .flatMap(([, { organisms }]) => organisms)
    .map(({ genome }) => describe(genome))
  show(`all g${end.generation}`, everybody)
  console.log(
    `with links of the old ones: ${everybody.filter((x) => x[1] > x[2]).length}, of the young ones: ${everybody.filter((x) => x[2] > x[1]).length}`
  )
} else if (variant === undefined) {
  const { NEAT } = algorithms
  const { config, genomeOptions, initConfig } = champion.genome
  const load = (network) =>
    NEAT.createGenome(
      NEAT.createConfig(config),
      NEAT.createState(),
      genomeOptions,
      initConfig,
      structuredClone(network)
    )
  const COUNT = 24
  const exam = async (name, pair) => {
    const rng = createRNG(name)
    const queue = []
    let links = 0
    for (let i = 0; i < COUNT; i++) {
      const [a, b] = pair(i).map(load)
      // The first of them counts as the better one, and gives the child its links.
      const child = a.crossover(b, 2, 1, rng)
      await child.mutate(rng)
      links += child.links.size / COUNT
      const executor = createExecutor(NEAT.createPhenotype(child))
      for (let k = 0; k < 8; k++)
        queue.push((game) => env.createNetworkPilot(executor, game))
    }
    const flights = [0, 1, 2].flatMap(
      (part) =>
        live(
          queue.filter((_, k) => k % 3 === part),
          `visit-${part}`,
          {
            residents: Array(8).fill(rule),
            ships: engine.PLAYER_STARTING_LIVES + 1,
            maxSeconds: 400,
          }
        ).flights
    )
    const points = flights.map(({ hits }) =>
      hits.reduce((sum, hit) => sum + hit.points, 0)
    )
    console.log(
      `${name.padEnd(22)} ${mean(points).toFixed(0).padStart(6)} \u00b1${(sd(points) / Math.sqrt(points.length)).toFixed(0).padEnd(4)} points ${links.toFixed(0).padStart(5)} links`
    )
  }
  await exam('old and old', () => [old, old])
  await exam('young and young', (i) => [young[i % 10], young[(i + 3) % 10]])
  await exam('old, and young', (i) => [old, young[i % 10]])
  await exam('young, and old', (i) => [young[i % 10], old])
} else {
  const target = file(`${variant}-${goal}-${seed}`)
  if (existsSync(target)) throw new Error(`${variant} has this run already`)
  const { generation } = champion
  species.organisms = species.organisms.map(({ organismState }, i) => ({
    organismState: { ...organismState, fitness: champion.fitness },
    genome: i < Number(visitors) ? young[i] : old,
  }))
  checkpoint.population.factoryOptions.species = [[id, species]]
  Object.assign(checkpoint, { generation, champion, best: champion })
  writeFileSync(
    target,
    JSON.stringify({
      seconds: 0,
      checkpoint: sealed(changed(structuredClone(checkpoint), variant)),
    })
  )
  console.log(
    `${variant}-${goal}-${seed}: ${visitors} visitors with about ${young[0].links.length} links, and the others with ${old.links.length}`
  )
}
