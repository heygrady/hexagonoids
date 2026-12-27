// node flights.mjs <run> <flights>
// Flies every network of a saved population many times, as in training, and writes down each flight and each close call. From this
// `judge.mjs` works out how well any number of flights tells good networks from bad ones.
import { readFileSync, writeFileSync } from 'node:fs'

import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { createExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { useBuild } from './variants.mjs'

useBuild('lessons')
const { env } = await import('../../03-hexagonoids-training/pilots.mjs')
const [, , run, flights] = process.argv
const goal = env.GOALS[run.split('-')[1]]
const { NEAT } = algorithms
const { checkpoint } = JSON.parse(
  readFileSync(new URL(`../out/${run}.json`, import.meta.url), 'utf8')
)
const { population, champion } = checkpoint
const { genomeOptions, initConfig } = champion.genome
const pilots = population.factoryOptions.species
  .flatMap(([, { organisms }]) => organisms)
  .map(({ genome }) => {
    const executor = createExecutor(
      NEAT.createPhenotype(
        NEAT.createGenome(
          NEAT.createConfig(population.config),
          NEAT.createState(),
          genomeOptions,
          initConfig,
          genome
        )
      )
    )
    return (game) => env.createNetworkPilot(executor, game)
  })

/** As in training: a world has 20 networks, and each of them flies four times and has the same four close calls. */
const NETWORKS = 20
const FLIGHTS = 4
const CALLS = 4
const cpu = () => {
  const { user, system } = process.cpuUsage()
  return (user + system) / 1e6
}
const spent = { flights: 0, calls: 0 }
/** What a flight was worth before anything is taken off, and what `scoreFlight` looks at to take something off. */
const partsOf = (x) => [
  Math.round(
    x.hits.reduce(
      (sum, hit) =>
        sum + hit.points * goal[hit.what] * Math.min(1, hit.speed / 0.2),
      0
    )
  ),
  x.hits.length,
  x.shotsFired,
  Math.round(x.timeMoving),
  Math.round(x.timeAlive),
  x.hits.reduce((sum, hit) => sum + hit.points, 0),
]
/** For each network a list of worlds: which one it was, the parts of each flight, and which close calls it got away from. */
const all = pilots.map(() => [])
for (let round = 0; round < Number(flights) / FLIGHTS; round++) {
  const rng = createRNG(`flights-${round}`)
  const order = pilots
    .map((_, i) => ({ i, place: rng.gen() }))
    .toSorted((a, b) => a.place - b.place)
    .map(({ i }) => i)
  for (let from = 0; from < order.length; from += NETWORKS) {
    const group = order.slice(from, from + NETWORKS)
    const moments = []
    let since = cpu()
    const flown = env.flyTogether(
      group.map((i) => pilots[i]),
      FLIGHTS,
      `flights-${round}-${from}`,
      goal.closeCalls ? { onCloseCall: (moment) => moments.push(moment) } : {}
    )
    spent.flights += cpu() - since
    since = cpu()
    const calls = Array.from(
      { length: Math.min(CALLS, moments.length) },
      (_, k) => moments[Math.floor((k * moments.length) / CALLS)]
    )
    for (const [k, i] of group.entries())
      all[i].push({
        world: `${round}-${from}`,
        flights: flown[k].map(partsOf),
        away: calls.map((call) => +env.getsAway(pilots[i], call, 33)),
      })
    spent.calls += cpu() - since
  }
}
writeFileSync(
  new URL(`../out/flights-${run}.json`, import.meta.url),
  JSON.stringify({ run, flights: Number(flights), spent, all })
)
const count = pilots.length * Number(flights)
console.log(
  `${run}: ${count} flights in ${spent.flights.toFixed(0)} s, and as many close calls in ${spent.calls.toFixed(0)} s`
)
