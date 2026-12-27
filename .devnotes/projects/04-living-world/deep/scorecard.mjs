// node scorecard.mjs [--flights 60] [--champions 3] [--among rule|own|both] [--rocks 32] <run> <generation> ...
// How good are the pilots of a population, and is it for the right reasons? The newest champions at each of those
// generations, or computing times such as 450s, fly a full turn of four ships each, as on the scoreboard, in worlds that no training saw. Eight of the ten ships there are
// rule-based pilots (`rule`), or all are networks of this run (`own`). For comparison, the same worlds have a
// rule-based pilot and two that see nothing: they hold thrust and fire, or only fire, with the gun of the networks.
import { championsUntil, pilotsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const count = Number(option('flights', 60))
const champions = Number(option('champions', 3))
const among = option('among', 'both')
const rocks = Number(option('rocks', 32))
const [run, ...generations] = words
const [, goal] = run.split('-')
// Also for pilots that learned in the arena as it was: they see and do the same.
useBuild('flights')
const { engine, env, mean, rule } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')
const pilotOf = await pilotsOf(run)
const SHIPS = engine.PLAYER_STARTING_LIVES + 1
const worth = (flight) => env.scoreFlight(env.GOALS[goal], flight)

/** An alarm when pilots get more than this part of their training score for something else than points of the game. */
const MOST_FOR_THE_REST = 0.2

const n = (x, digits = 0) => (Number.isFinite(x) ? x : 0).toFixed(digits)
const middle = (list, part = 0.5) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length * part)] ?? 0
const COLUMNS = {
  'in training': (_, said) => (said === undefined ? '-' : n(said)),
  'points, four ships': (f) => n(mean(f.map((x) => x.points))),
  median: (f) => n(middle(f.map((x) => x.points))),
  'best tenth': (f) =>
    n(
      middle(
        f.map((x) => x.points),
        0.9
      )
    ),
  none: (f) => `${n(100 * mean(f.map((x) => +(x.points === 0))))}%`,
  'a minute': (f, _, minutes) => n(mean(f.map((x) => x.points)) / minutes),
  'ship lives': (f, _, minutes) =>
    `${n((60 * minutes) / Math.max(1 / count, mean(f.map((x) => x.crashes))))} s`,
  'into rocks/min': (f, _, minutes) =>
    n(mean(f.map((x) => x.intoRocks)) / minutes, 2),
  'rocks/min': (f, _, minutes) => n(mean(f.map((x) => x.rocks)) / minutes, 1),
  'ships/min': (f, _, minutes) => n(mean(f.map((x) => x.kills)) / minutes, 2),
  'shots/min': (f, _, minutes) =>
    n(mean(f.map((x) => x.shotsFired)) / minutes, 1),
  hit: (f) =>
    `${n((100 * mean(f.map((x) => x.hits.length))) / mean(f.map((x) => x.shotsFired)))}%`,
  'longest burst': (f) => n(mean(f.map((x) => x.longestBurst)), 1),
  moving: (f) =>
    `${n((100 * mean(f.map((x) => x.timeMoving))) / mean(f.map((x) => x.timeAlive)))}%`,
  'training score': (f) => n(mean(f.map(worth))),
  'not for points': (f) => {
    const all = mean(f.map(worth))
    const rest = mean(f.map((x) => worth({ ...x, hits: [] })))
    return `${n((100 * rest) / all)}%${rest / all > MOST_FOR_THE_REST ? ' (!)' : ''}`
  },
}
const titles = Object.keys(COLUMNS)
const line = (cells) =>
  console.log(cells.map((cell, i) => cell.padStart(i ? 8 : 16)).join(' '))
const row = (name, said, flights) => {
  const minutes = mean(flights.map((x) => x.timeAlive)) / 60_000
  const all = flights.map((x) => ({
    ...x,
    points: x.hits.reduce((sum, { points }) => sum + points, 0),
    rocks: x.hits.filter(({ what }) => what === 'rock').length,
    kills: x.hits.filter(({ what }) => what === 'ship').length,
  }))
  line([
    name,
    ...Object.values(COLUMNS).map((column) => column(all, said, minutes)),
  ])
}

/** Presses the same keys all the time, with the hands of a network. */
const holds = (thrust) => {
  const executor = { forward: () => [thrust, 1, 0, 0] }
  return (game) => env.createNetworkPilot(executor, game)
}

const pilotsAt = (at) => championsUntil(run, at).slice(-champions)
const exam = (creates, own) => {
  const world = own
    ? { seats: 10 }
    : { seats: 10, residents: Array(8).fill(rule) }
  const queue = Array.from(
    { length: count },
    (_, i) => creates[i % creates.length]
  )
  // A few worlds and not one: they differ.
  const size = Math.ceil(count / 3)
  return [0, 1, 2].flatMap(
    (i) =>
      live(queue.slice(i * size, (i + 1) * size), `exam-${i}`, {
        ...world,
        ships: SHIPS,
        maxSeconds: 400,
        rocks,
      }).flights
  )
}

for (const own of among === 'both' ? [false, true] : [among === 'own']) {
  console.log(
    `\n${run}, ${own ? 'among themselves' : 'among rule-based pilots'}`
  )
  line(['', ...titles.map((title) => title.slice(0, 8))])
  for (const [name, create] of [
    ['rule-based', rule],
    ['thrust and fire', holds(1)],
    ['fire, standing', holds(0)],
  ])
    row(name, undefined, exam([create], false))
  for (const generation of generations) {
    const last = pilotsAt(generation)
    if (last.length === 0) continue
    const creates = last.map(({ champion }) => pilotOf(champion))
    row(
      `g${last.at(-1).champion.generation}`,
      mean(last.map(({ champion }) => champion.fitness)),
      exam(creates, own)
    )
  }
}
