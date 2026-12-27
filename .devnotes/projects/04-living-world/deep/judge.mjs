// node judge.mjs <run> ...
// How well does a number of flights tell good networks from bad ones? Works on what `flights.mjs` wrote. Selection sees some worlds,
// and other worlds say how good the chosen ones really are. So the luck of a choice never counts as its gain.
import { readFileSync } from 'node:fs'

import { createRNG } from '@neat-evolution/utils'

const sum = (list) => list.reduce((total, x) => total + x, 0)
const mean = (list) => sum(list) / Math.max(1, list.length)
const variance = (list) => {
  const m = mean(list)
  return list.reduce((total, x) => total + (x - m) ** 2, 0) / (list.length - 1)
}
const pct = (x, digits = 0) => `${(100 * x).toFixed(digits)}%`
const share = (x, full) => Math.min(1, x / full)

/** As `scoreFlight` does it, from the parts of one flight or of many flights together. */
const worth = ([points, hits, shots, moving, alive], flights = 1) =>
  (points / flights) *
  share(moving / Math.max(1, alive), 0.6) *
  share(hits / Math.max(1, shots), 0.3) *
  share(alive / flights / 1000, 30)
const together = (flights) =>
  [0, 1, 2, 3, 4].map((k) => sum(flights.map((x) => x[k])))
const awayOf = (worlds) => {
  const calls = worlds.flatMap(({ away }) => away)
  return calls.length === 0 ? 1 : mean(calls)
}
const flightsOf = (worlds) => worlds.flatMap(({ flights }) => flights)

/** Ways to make a score out of the same flights. */
const SCORES = {
  /** Each world for itself, and then the average. */
  today: (worlds) =>
    mean(
      worlds.map(
        ({ flights, away }) =>
          mean(flights.map((x) => worth(x))) *
          (away.length === 0 ? 1 : mean(away)) ** 2
      )
    ),
  /** The share of close calls from all worlds, and only then its square. */
  'calls together': (worlds) =>
    mean(flightsOf(worlds).map((x) => worth(x))) * awayOf(worlds) ** 2,
  /** The parts from all flights, and only then what is taken off. */
  'all together': (worlds) => {
    const flights = flightsOf(worlds)
    return worth(together(flights), flights.length) * awayOf(worlds) ** 2
  },
  /** More flights, but only the eight close calls of two worlds: what `many` did. */
  'only eight calls': (worlds) =>
    mean(flightsOf(worlds).map((x) => worth(x))) *
    awayOf(worlds.slice(0, 2)) ** 2,
  'points alone': (worlds) => mean(flightsOf(worlds).map((x) => x[5])),
  'close calls alone': awayOf,
}

for (const run of process.argv.slice(2)) {
  const { all, spent, flights } = JSON.parse(
    readFileSync(new URL(`../out/flights-${run}.json`, import.meta.url), 'utf8')
  )
  const seconds = (spent.flights + spent.calls) / (all.length * flights)
  console.log(
    `\n${run}: ${all.length} networks, ${flights} flights each, ${(1000 * seconds).toFixed(2)} ms for one, ${pct(spent.calls / (spent.flights + spent.calls))} of it for close calls`
  )
  console.log(
    '  a score of            average   networks differ   8 flights off   real part of 8   half real with'
  )
  for (const [name, score] of Object.entries(SCORES)) {
    const row = [8, 80].map((n) => {
      const size = n / 4
      const scores = all.map((worlds) =>
        Array.from({ length: Math.floor(worlds.length / size) }, (_, k) =>
          score(worlds.slice(size * k, size * (k + 1)))
        )
      )
      const off = mean(scores.map(variance))
      const real = Math.max(
        1e-12,
        variance(scores.map(mean)) - off / scores[0].length
      )
      return { average: mean(scores.flat()), off, real, n }
    })
    const [few, many] = row
    console.log(
      `  ${name.padEnd(18)} ${few.average.toFixed(few.average < 2 ? 3 : 0).padStart(10)} ${pct(Math.sqrt(many.real) / many.average, 1).padStart(17)} ${pct(Math.sqrt(few.off) / few.average).padStart(15)} ${pct(few.real / (few.real + few.off), 1).padStart(16)} ${String(Math.round((many.n * many.off) / many.real)).padStart(12)} flights`
    )
  }

  // Does it help when all networks get the same luck? The four close calls of a world are the same for its twenty networks.
  const worlds = [...Map.groupBy(all.flat(), ({ world }) => world).values()]
  const [inFlights, inCalls] = [
    ({ flights }) => mean(flights.map((x) => worth(x))),
    ({ away }) => mean(away),
  ].map((of) => {
    const groups = worlds
      .filter((list) => list[0].away.length > 0 || of(list[0]) >= 0)
      .map((list) => list.map(of))
    const inside = mean(groups.map(variance))
    const between = variance(groups.map(mean)) - inside / groups[0].length
    return Math.max(0, between) / (inside + Math.max(0, between))
  })
  console.log(
    `  shared by all networks of a world: ${pct(inFlights, 1)} of the luck in flights, ${pct(inCalls, 1)} in close calls`
  )

  const rng = createRNG(run)
  const TIMES = 400
  const PICKED = all.length / 5
  /** What a choice is judged by, for each world: the score of today, and the plain points of the game. */
  const judges = [SCORES.today, SCORES['points alone']].map((of) => {
    const each = all.map((list) => list.map((world) => of([world])))
    return { each, whole: each.map(sum) }
  })
  const mixed = Array.from({ length: all[0].length }, (_, i) => i)
  const shuffle = () => {
    for (let i = mixed.length - 1; i > 0; i--) {
      const k = Math.floor(rng.gen() * (i + 1))
      const swap = mixed[i]
      mixed[i] = mixed[k]
      mixed[k] = swap
    }
  }
  /** How much better the picked ones are than all. `choose(see)` returns numbers of networks, best first. */
  const show = (name, choose, score, most) => {
    const gains = [[], []]
    for (let time = 0; time < TIMES; time++) {
      shuffle()
      const see = (i, flown) =>
        score(mixed.slice(0, flown / 4).map((k) => all[i][k]))
      const seen = mixed.slice(0, most / 4)
      const best = choose(
        all.map((_, i) => i),
        see
      ).slice(0, PICKED)
      for (const [k, { each, whole }] of judges.entries()) {
        const real = whole.map((x, i) => x - sum(seen.map((w) => each[i][w])))
        gains[k].push(mean(best.map((i) => real[i])) / mean(real) - 1)
      }
    }
    console.log(
      `  ${name.padEnd(50)} ${gains.map((list) => `${pct(mean(list), 1).padStart(6)} \u00b1${pct(Math.sqrt(variance(list) / TIMES), 1)}`).join('   ')}`
    )
  }
  const ranked = (who, worthOf) =>
    who
      .map((i) => [worthOf(i), i])
      .toSorted((a, b) => b[0] - a[0])
      .map(([, i]) => i)
  console.log(
    '  the picked fifth is better than all by                 in score    in points'
  )
  for (const [flown, names] of [
    [8, ['today', 'all together', 'points alone']],
    [24, ['today']],
    [40, ['today', 'all together', 'points alone']],
    [80, ['today', 'only eight calls', 'points alone']],
    [160, ['today']],
    [320, ['today']],
  ])
    for (const name of names)
      show(
        `${flown} flights, ${name}`,
        (who, see) => ranked(who, (i) => see(i, flown)),
        SCORES[name],
        flown
      )
  /** As `createWorldSchedule` does it: who stops early gets the average for the flights that it did not have. */
  const inStages = (stages) => {
    const most = stages.at(-1)[0]
    return [
      (who, see) => {
        const average = mean(who.map((i) => see(i, stages[0][0])))
        const flown = new Map(who.map((i) => [i, 0]))
        const score = (i) => {
          const n = flown.get(i)
          return n === 0 ? 0 : (see(i, n) * n + average * (most - n)) / most
        }
        for (const [until, stay] of stages)
          for (const i of ranked(who, score).slice(0, stay)) flown.set(i, until)
        return ranked(who, score)
      },
      SCORES.today,
      most,
    ]
  }
  /** Flights in all until the end of a stage, and how many are in it. */
  for (const stages of [
    [
      [16, 100],
      [40, 50],
      [100, 20],
    ],
    [
      [24, 100],
      [64, 40],
    ],
    [
      [32, 100],
      [80, 50],
      [200, 20],
    ],
    [
      [40, 100],
      [140, 40],
    ],
  ]) {
    const average = sum(
      stages.map(
        ([until, stay], k) => (stay * (until - (stages[k - 1]?.[0] ?? 0))) / 100
      )
    )
    show(
      `${average} on average, ${stages.map(([until, stay]) => `${until} for ${stay}`).join(', ')}`,
      ...inStages(stages)
    )
  }
}
