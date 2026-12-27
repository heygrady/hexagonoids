// node recorded.mjs [--flights 60] [--rocks 32,80] <recording, or run> ...
// How good are the champions that a game recorded while somebody played it? Each flies full turns of four ships among eight
// rule-based pilots, in worlds that no training saw, all in the same ones. A recording is the path of its `.jsonl` or `.jsonl.gz`
// file, and the champions are next to it. A run of `train.mjs` gives the numbers to compare with.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { championsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const count = Number(option('flights', 60))
const amounts = option('rocks', '32,80').split(',').map(Number)
useBuild('points')
const { engine, env, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')
const SHIPS = engine.PLAYER_STARTING_LIVES + 1
/** The generations of a run to compare with. */
const AT = [50, 100, 200, 300, 400, 500]

const valueOf = (value) => Object.values(value)[0]
/** The champions of a recording, with their goals. */
const recorded = (file) => {
  const bytes = readFileSync(file)
  const text = (file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString()
  const folder = file.slice(0, file.lastIndexOf('/') + 1)
  return text
    .trim()
    .split('\n')
    .flatMap((line) => JSON.parse(line).resourceLogs ?? [])
    .flatMap(({ scopeLogs }) => scopeLogs)
    .flatMap(({ logRecords }) => logRecords)
    .filter(({ eventName }) => eventName?.endsWith('.champion'))
    .map(({ attributes }) => {
      const { goal, attachment } = Object.fromEntries(
        attributes.map(({ key, value }) => [key, valueOf(value)])
      )
      const champion = JSON.parse(readFileSync(folder + attachment, 'utf8'))
      return { goal, champion }
    })
}
const trained = (run) => {
  const all = championsOf(run)
  return AT.flatMap(
    (at) => all.findLast((x) => x.champion.generation <= at) ?? []
  ).map(({ champion }) => ({ goal: run, champion }))
}

const exam = (create, rocks) => {
  const worlds = [0, 1, 2].map((i) =>
    live(Array(Math.ceil(count / 3)).fill(create), `recorded-${i}`, {
      residents: Array(8).fill(rule),
      ships: SHIPS,
      maxSeconds: 400,
      rocks,
    })
  )
  const flights = worlds.flatMap((world) => world.flights)
  const points = flights.map(({ hits }) =>
    hits.reduce((sum, hit) => sum + hit.points, 0)
  )
  const crashes = mean(flights.map((x) => x.crashes))
  const seconds = mean(flights.map((x) => x.timeAlive)) / 1000
  const error = sd(points) / Math.sqrt(points.length)
  const share = mean(flights.map((x) => x.intoRocks)) / crashes
  return `${mean(points).toFixed(0).padStart(6)} ±${error.toFixed(0).padEnd(4)} ${(seconds / crashes).toFixed(0).padStart(3)} s ${(100 * share).toFixed(0).padStart(3)}%`
}
const row = (name, create) =>
  console.log(
    name.padEnd(28),
    amounts.map((rocks) => exam(create, rocks)).join('   |')
  )

console.log(
  `${''.padEnd(28)} ${amounts.map((rocks) => `${rocks} rocks`.padEnd(27)).join('')}\n${''.padEnd(28)} points, how long a ship lives, how many of the crashes are into rocks`
)
row('rule-based', rule)
for (const word of words) {
  const list = word.includes('.jsonl') ? recorded(word) : trained(word)
  list.sort(
    (a, b) =>
      a.goal.localeCompare(b.goal) ||
      a.champion.generation - b.champion.generation
  )
  for (const { goal, champion } of list) {
    const executor = championExecutor(algorithms.NEAT, champion)
    row(`${goal} g${champion.generation}`, (game) =>
      env.createNetworkPilot(executor, game)
    )
  }
}
