// node measure.mjs <run> ...
// Which number from a few flights says best how good a network really is? Works on what `flights.mjs` wrote. A measure sees a few
// flights of the first half of the worlds, and the truth is the average score, or the average points, in the other half. Weights for a
// mixture are fitted on one population and tried on the others.
import { readFileSync } from 'node:fs'

const sum = (list) => list.reduce((total, x) => total + x, 0)
const mean = (list) => sum(list) / Math.max(1, list.length)
const share = (x, full) => Math.min(1, x / full)
const covariance = (a, b) => {
  const [x, y] = [mean(a), mean(b)]
  return sum(a.map((value, i) => (value - x) * (b[i] - y))) / (a.length - 1)
}

/** As `scoreFlight` does it. */
const worth = ([points, hits, shots, moving, alive]) =>
  points *
  share(moving / Math.max(1, alive), 0.6) *
  share(hits / Math.max(1, shots), 0.3) *
  share(alive / 1000, 30)
const median = (list) => {
  const sorted = list.toSorted((a, b) => a - b)
  const half = sorted.length / 2
  return (sorted[Math.floor(half - 0.5)] + sorted[Math.floor(half)]) / 2
}

/** Each measure gets the flights, the close calls, and the close calls less what is usual in that moment. */
const MEASURES = {
  'score as today': ({ worlds }) =>
    mean(worlds.map((x) => mean(x.flights.map(worth)) * mean(x.away) ** 2)),
  'score without close calls': ({ flights }) => mean(flights.map(worth)),
  'square root of it': ({ flights }) =>
    mean(flights.map((x) => Math.sqrt(worth(x)))),
  'logarithm of it': ({ flights }) =>
    mean(flights.map((x) => Math.log(100 + worth(x)))),
  'at most 1,000 a flight': ({ flights }) =>
    mean(flights.map((x) => Math.min(1000, worth(x)))),
  'median flight': ({ flights }) => median(flights.map(worth)),
  'points for the goal, nothing taken off': ({ flights }) =>
    mean(flights.map((x) => x[0])),
  'points of the game': ({ flights }) => mean(flights.map((x) => x[5])),
  'square root of the points of the game': ({ flights }) =>
    mean(flights.map((x) => Math.sqrt(x[5]))),
  hits: ({ flights }) => mean(flights.map((x) => x[1])),
  'points a second': ({ flights }) =>
    sum(flights.map((x) => x[5])) / sum(flights.map((x) => x[4])),
  'hits a shot': ({ flights }) =>
    sum(flights.map((x) => x[1])) / Math.max(1, sum(flights.map((x) => x[2]))),
  'time until the crash': ({ flights }) => mean(flights.map((x) => x[4])),
  'share of time in motion': ({ flights }) =>
    sum(flights.map((x) => x[3])) / sum(flights.map((x) => x[4])),
  'close calls': ({ worlds }) => mean(worlds.flatMap((x) => x.away)),
  'close calls, less the usual': ({ worlds }) =>
    mean(worlds.flatMap((x) => x.less)),
}
/** A few flights of a network in one world, as if they were one long flight. */
const longFlight = (flights) =>
  [0, 1, 2, 3, 4, 5].map((k) => sum(flights.map((x) => x[k])))
const inWorlds =
  (of) =>
  ({ worlds }) =>
    mean(worlds.map((x) => of(longFlight(x.flights), x)))
const travel = ([, , , moving, alive]) =>
  share(moving / Math.max(1, alive), 0.6)
const aim = ([, hits, shots]) => share(hits / Math.max(1, shots), 0.3)
/** Points for the goal in a minute. */
const rate = ([points, , , , alive]) => (60000 * points) / Math.max(1000, alive)
/** 1 for a network that gets away as often as the others in that world. */
const dodges = ({ away, less }) => {
  const own = mean(away)
  return own / Math.max(0.1, own - mean(less))
}
Object.assign(MEASURES, {
  'goal points a minute': inWorlds(rate),
  '... x travel': inWorlds((x) => rate(x) * travel(x)),
  '... x travel x aim': inWorlds((x) => rate(x) * travel(x) * aim(x)),
  '... x travel x calls squared': inWorlds(
    (x, { away }) => rate(x) * travel(x) * mean(away) ** 2
  ),
  '... x travel x aim x calls squared': inWorlds(
    (x, { away }) => rate(x) * travel(x) * aim(x) * mean(away) ** 2
  ),
  '... x travel x aim x fair calls squared': inWorlds(
    (x, world) => rate(x) * travel(x) * aim(x) * dodges(world) ** 2
  ),
  'root of goal points x travel': inWorlds((x) => Math.sqrt(x[0]) * travel(x)),
  'root of goal points a minute x travel': inWorlds(
    (x) => Math.sqrt(rate(x)) * travel(x)
  ),
  'root of (a minute x travel x aim) x calls': inWorlds(
    (x, { away }) => Math.sqrt(rate(x) * travel(x) * aim(x)) * mean(away)
  ),
  'root of (a minute x travel x aim) x fair calls': inWorlds(
    (x, world) => Math.sqrt(rate(x) * travel(x) * aim(x)) * dodges(world)
  ),
  'root of (score x calls squared), per world': inWorlds(
    (x, { flights, away }) => Math.sqrt(mean(flights.map(worth))) * mean(away)
  ),
  'root of goal points a minute x travel x fair calls': inWorlds(
    (x, world) => Math.sqrt(rate(x)) * travel(x) * dodges(world)
  ),
})
const NAMES = Object.keys(MEASURES)

const load = (run) => {
  const { all } = JSON.parse(
    readFileSync(new URL(`../out/flights-${run}.json`, import.meta.url), 'utf8')
  )
  const worlds = Map.groupBy(all.flat(), ({ world }) => world)
  for (const list of worlds.values()) {
    const usual = list[0].away.map((_, k) => mean(list.map((x) => x.away[k])))
    for (const x of list) x.less = x.away.map((away, k) => away - usual[k])
  }
  // Rare worlds without a crash have no close call.
  for (const list of all)
    for (const x of list) if (x.away.length === 0) x.away = x.less = [0]
  const half = all[0].length / 2
  const truthOf = (name, from, to) =>
    all.map((list) => {
      const part = list.slice(from, to)
      return MEASURES[name]({
        worlds: part,
        flights: part.flatMap((x) => x.flights),
      })
    })
  return {
    run,
    all,
    half,
    truths: ['score as today', 'points of the game'].map((name) => {
      const [a, b, whole] = [
        [half, half * 1.5],
        [half * 1.5, half * 2],
        [half, half * 2],
      ].map(([from, to]) => truthOf(name, Math.floor(from), Math.floor(to)))
      // Two quarters agree only in what is real.
      return { name, whole, real: Math.max(1e-12, covariance(a, b)) }
    }),
  }
}

/** For each look at so many flights, all measures of all networks. */
const looks = ({ all, half }, flown) => {
  const size = flown / 4
  return Array.from({ length: Math.floor(half / size) }, (_, k) => {
    const rows = all.map((list) => {
      const worlds = list.slice(k * size, (k + 1) * size)
      const look = { worlds, flights: worlds.flatMap((x) => x.flights) }
      return NAMES.map((name) => MEASURES[name](look))
    })
    return NAMES.map((_, m) => rows.map((row) => row[m]))
  })
}

/** How well a measure agrees with the truth: 1 would be the truth itself. The gain of a choice grows with it. */
const agreement = (columns, { whole, real }) => {
  const with_ = mean(columns.map((column) => covariance(column, whole)))
  const own = mean(columns.map((column) => covariance(column, column)))
  return with_ / Math.sqrt(Math.max(1e-30, own * real))
}

/** Weights for a mixture, by least squares with a little shrinking. Each measure counts in its own spread. */
const MIXED = [
  'score without close calls',
  'square root of it',
  'points of the game',
  'square root of the points of the game',
  'hits a shot',
  'time until the crash',
  'share of time in motion',
  'close calls, less the usual',
].map((name) => NAMES.indexOf(name))
const fit = (seen, { whole }) => {
  const size = MIXED.length
  const a = Array.from({ length: size }, () => Array(size + 1).fill(0))
  const spread = MIXED.map((m) =>
    Math.sqrt(mean(seen.map((look) => covariance(look[m], look[m]))))
  )
  for (const look of seen)
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++)
        a[i][j] +=
          covariance(look[MIXED[i]], look[MIXED[j]]) /
          (spread[i] * spread[j] * seen.length)
      a[i][size] +=
        covariance(look[MIXED[i]], whole) / (spread[i] * seen.length)
    }
  for (let i = 0; i < size; i++) a[i][i] += 0.1
  for (let i = 0; i < size; i++) {
    const pivot = a[i][i]
    for (let j = i; j <= size; j++) a[i][j] /= pivot
    for (let k = 0; k < size; k++) {
      if (k === i) continue
      const factor = a[k][i]
      for (let j = i; j <= size; j++) a[k][j] -= factor * a[i][j]
    }
  }
  return a.map((row) => row[size])
}
const mix = (look, weights) => {
  const spread = MIXED.map((m) => Math.sqrt(covariance(look[m], look[m])))
  return look[0].map((_, i) =>
    sum(MIXED.map((m, k) => (weights[k] * look[m][i]) / (spread[k] || 1)))
  )
}

const populations = process.argv.slice(2).map(load)
const seen = new Map(
  populations.map((population) => [
    population,
    Object.fromEntries([8, 24, 40, 80].map((n) => [n, looks(population, n)])),
  ])
)
const pct = (x) => `${(100 * x).toFixed(0)}%`.padStart(6)
for (const population of populations) {
  for (const [t, truth] of population.truths.entries()) {
    console.log(
      `\n${population.run}: agreement with the real ${truth.name}, for 8, 24, 40, 80 flights, and worth how many times as many flights`
    )
    const base = agreement(
      seen.get(population)[24].map((look) => look[0]),
      truth
    )
    const show = (name, column) => {
      const row = [8, 24, 40, 80].map((n) =>
        agreement(seen.get(population)[n].map(column), truth)
      )
      console.log(
        `  ${name.padEnd(40)} ${row.map(pct).join(' ')}   ${(Math.sign(row[1]) * (row[1] / base) ** 2).toFixed(1).padStart(6)}`
      )
    }
    for (const [m, name] of NAMES.entries()) show(name, (look) => look[m])
    for (const other of populations) {
      const weights = fit(seen.get(other)[24], other.truths[t])
      show(
        `mixture fitted on ${other.run}${other === population ? ' (itself)' : ''}`,
        (look) => mix(look, weights)
      )
    }
  }
}
