import { hardTests } from './hard-tests.mjs'
// One training run in this thread. The same options and seed always give the same result.
import * as lib from './lib.mjs'
import { pairs, rematchAfterPairs } from './pairs.mjs'
import { rematch, sharedTests } from './shared-tests.mjs'
const { exam, gauntlet, matchScores, createRun, correlation } = lib
let tournament

/** Scores one generation. entries: [{ species, index, organism, agent }] */
export const scorers = {
  pairs,
  sharedTests,
  hardTests,
  exam: () => async (entries) => entries.map((e) => 1 - exam(e.agent).random),
  // the exam, half against a random mover and half against a perfect player
  examBoth: () => async (entries) =>
    entries.map((e) => {
      const x = exam(e.agent)
      return 1 - (x.random + x.perfect) / 2
    }),
  // only the page's fixed opponents, without the tournament
  seed: (o) => async (entries, rng) =>
    entries.map((e, i) =>
      gauntlet(e.agent, rng.derive(`seed:${i}`), o.repeat ?? 25)
    ),
  // the page's real GlickoStrategy with the page's options; only the games are played on tables
  page: (o) => {
    let strategy
    return async (entries, rng) => {
      tournament ??= {
        ...(await import('@heygrady/tournament-strategy')),
        ...(await import('./page-options.mjs')),
      }
      strategy ??= new tournament.GlickoStrategy({
        ...tournament.defaultStrategyOptions,
        ...o.strategy,
      })
      const agents = new Map()
      const agentFor = (genome) => {
        let a = agents.get(genome)
        if (a === undefined) agents.set(genome, (a = o.toAgent({ genome })))
        return a
      }
      for (const e of entries) agents.set(e.organism.genome, e.agent)
      const games = rng.derive('games')
      const context = {
        evaluateGenomeEntry: async ([s, i, g]) => [
          s,
          i,
          gauntlet(agentFor(g), games),
        ],
        evaluateGenomeEntryBatch: async (list) => {
          const [a, b] = list
          const [x, y] = matchScores(agentFor(a[2]), agentFor(b[2]), games)
          return [
            [a[0], a[1], x],
            [b[0], b[1], y],
          ]
        },
      }
      const at = new Map(entries.map((e, k) => [`${e.species}:${e.index}`, k]))
      const out = Array(entries.length)
      for await (const [s, i, f] of strategy.evaluate(
        context,
        entries.map((e) => [e.species, e.index, e.organism.genome])
      ))
        out[at.get(`${s}:${i}`)] = f
      return out
    }
  },
}

export const train = async (options, seed) => {
  const started = performance.now()
  const run = await createRun(options, seed)
  const { population, rng, toAgent, size } = run
  const score = (
    typeof options.score === 'function'
      ? options.score
      : scorers[options.score ?? 'exam']
  )({ ...options, toAgent })
  const generations = Math.round((options.agents ?? 10_000) / size)
  const every = Math.max(1, Math.round(generations / (options.points ?? 10)))
  const rows = []
  let site
  for (let g = 0; g < generations; g++) {
    if (g > 0) await population.evolve(rng.derive(`evolve:${g}`))
    const entries = []
    for (const [species, s] of population.species)
      s.organisms.forEach((organism, index) =>
        entries.push({ species, index, organism, agent: toAgent(organism) })
      )
    const fitness = await score(entries, rng.derive(`score:${g}`), g)
    let best = 0
    entries.forEach((e, i) => {
      e.organism.fitness = fitness[i]
      if (fitness[i] > fitness[best]) best = i
    })
    // The page keeps the best fitness ever seen
    if (site === undefined || fitness[best] > site.fitness)
      site = { fitness: fitness[best], g, exam: exam(entries[best].agent) }
    if (g % every === 0 || g === generations - 1) {
      const e = exam(entries[best].agent)
      const all = entries.map((x) => exam(x.agent).random)
      const genome = entries[best].organism.genome
      rows.push({
        g,
        agents: (g + 1) * size,
        fitness: fitness[best],
        random: e.random,
        perfect: e.perfect,
        blunders: e.blunders,
        positions: e.positions,
        strongest: Math.min(...all),
        match: correlation(
          fitness,
          all.map((x) => -x)
        ),
        site: site.exam.random,
        siteG: site.g,
        links: genome.links.size,
        hidden: genome.hiddenNodes.size,
        meanLinks:
          entries.reduce((n, x) => n + x.organism.genome.links.size, 0) /
          entries.length,
        species: population.species.size,
      })
    }
  }
  const last = rows.at(-1)
  // Phase 4: a rematch between the champions of all generations
  let pick
  if (score.state) {
    const i =
      options.score !== 'pairs'
        ? rematch(score.state.hall, rng.derive('rematch'), {
            slips: 0.25,
            points: [1, 0.8, 0],
          })
        : rematchAfterPairs(score.state.hall, rng.derive('rematch'))
    const e = exam(score.state.hall[i])
    pick = {
      rematch: e.random,
      rematchPerfect: e.perfect,
      rematchG: i,
      gamesPerAgent: score.state.games / generations,
    }
  }
  // every move of the last champion, as one 9-bit number for each position
  const champion = score.state?.hall.at(-1)
  const table =
    champion &&
    lib.positions
      .map((key) =>
        champion(key)
          .reduce((m, sq) => m | (1 << sq), 0)
          .toString(16)
          .padStart(3, '0')
      )
      .join('')
  return {
    table,
    ...last,
    ...pick,
    sitePerfect: site.exam.perfect,
    seconds: (performance.now() - started) / 1000,
    rows,
  }
}
