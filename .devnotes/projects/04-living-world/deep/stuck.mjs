// node stuck.mjs <recording> <goal> <links, ...>            how good is the last recorded champion with fewer links?
// node stuck.mjs <recording> <goal> <links> <variant> <seed>  makes a population of it, as a run of the variant for `train.mjs`
// The population of a person is in the browser. This makes one like it: 100 copies of its last recorded champion.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { recorded } from './champions.mjs'
import { changed, sealed } from './fork.mjs'
import { trim } from './trim.mjs'
import { useBuild } from './variants.mjs'

useBuild('lessons')
const { engine, env, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')

const [, , recording, goal, sizes, variant, seed] = process.argv
const { champion } = recorded(recording)
  .filter((x) => x.goal === goal)
  .toSorted((a, b) => a.champion.generation - b.champion.generation)
  .at(-1)
const executorOf = (network) =>
  championExecutor(algorithms.NEAT, {
    ...champion,
    genome: { ...champion.genome, factoryOptions: network },
  })
const SHIPS = engine.PLAYER_STARTING_LIVES + 1
const fly = (executor, seed, count, onSight) =>
  live(
    Array(count).fill((game) => {
      const pilot = env.createNetworkPilot(executor, game)
      return {
        fly: (state, id) => {
          onSight?.(state, id)
          return pilot.fly(state, id)
        },
      }
    }),
    seed,
    { residents: Array(8).fill(rule), ships: SHIPS, maxSeconds: 400 }
  ).flights

const full = champion.genome.factoryOptions
/** What it saw in flights of its own. */
const moments = []
let steps = 0
fly(executorOf(full), 'sights', 40, (state, id) => {
  if (steps++ % 97 === 0 && moments.length < 600)
    moments.push([...env.encodeGameState(state, id)])
})
const keysOf = (network) => {
  const executor = executorOf(network)
  return moments.map((moment) =>
    JSON.stringify(env.decodeOutputs(executor.forward(moment)))
  )
}

if (variant === undefined) {
  const keys = keysOf(full)
  for (const size of [full.links.length, ...sizes.split(',').map(Number)]) {
    const network = trim(full, moments, size)
    const flights = [0, 1, 2, 3].flatMap((i) =>
      fly(executorOf(network), `trim-${i}`, 50)
    )
    const points = flights.map(({ hits }) =>
      hits.reduce((sum, hit) => sum + hit.points, 0)
    )
    const other = mean(keysOf(network).map((x, i) => +(x !== keys[i])))
    console.log(
      `${String(network.links.length).padStart(5)} links ${String(network.hiddenNodes.length).padStart(4)} hidden ${mean(points).toFixed(0).padStart(6)} \u00b1${(sd(points) / Math.sqrt(points.length)).toFixed(0)} points ${(mean(flights.map((x) => x.timeAlive)) / 1000 / mean(flights.map((x) => x.crashes))).toFixed(0).padStart(4)} s ${(100 * other).toFixed(0).padStart(4)}% other keys`
    )
  }
} else {
  const file = (name) => new URL(`../out/${name}.json`, import.meta.url)
  const target = file(`${variant}-${goal}-${seed}`)
  if (existsSync(target)) throw new Error(`${variant} has this run already`)
  const network = trim(full, moments, Number(sizes))
  // Everything else is from a population that learned the same.
  const { checkpoint } = JSON.parse(
    readFileSync(file(`squared-${goal}-1`), 'utf8')
  )
  const { generation } = champion
  const like = {
    ...champion,
    genome: { ...champion.genome, factoryOptions: network },
  }
  const [[id, species]] = checkpoint.population.factoryOptions.species
  species.organisms = species.organisms.map(({ organismState }) => ({
    organismState: { ...organismState, fitness: champion.fitness },
    genome: network,
  }))
  checkpoint.population.factoryOptions.species = [[id, species]]
  Object.assign(checkpoint, { generation, champion: like, best: like })
  writeFileSync(
    target,
    JSON.stringify({
      seconds: 0,
      checkpoint: sealed(changed(structuredClone(checkpoint), variant)),
    })
  )
  console.log(
    `${variant}-${goal}-${seed} goes on from generation ${generation} with ${network.links.length} links`
  )
}
