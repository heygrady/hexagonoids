// node playoff.mjs <condition> <results.jsonl...>: train k populations, let their champions play the
// same fresh matches, and offer the winner. How strong is it?
import { readFileSync } from 'node:fs'
import { createRNG } from '@neat-evolution/utils'
import { exam, positions } from './lib.mjs'
import { makeTest, play } from './shared-tests.mjs'
const [name, ...files] = process.argv.slice(2)
const runs = files
  .flatMap((f) =>
    readFileSync(f, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
  )
  .filter((r) => r.name === name)
  .sort((a, b) => a.seed - b.seed)
const agents = runs.map((r) => {
  const moves = new Map(
    positions.map((key, i) => {
      const m = parseInt(r.table.slice(3 * i, 3 * i + 3), 16)
      return [key, [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((s) => m & (1 << s))]
    })
  )
  const agent = (key) => moves.get(key)
  agent.exam = exam(agent)
  if (Math.abs(agent.exam.random - r.random) > 1e-9)
    throw new Error(`seed ${r.seed}: the saved moves are not the agent`)
  return agent
})
console.log(name, agents.length, 'runs')
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length
const med = (x) => {
  x = [...x].sort((a, b) => a - b)
  const m = x.length / 2
  return x.length % 2 ? x[m | 0] : (x[m - 1] + x[m]) / 2
}
const report = (label, picked) => {
  const l = picked.map((a) => a.exam)
  console.log(
    label.padEnd(44),
    'random',
    (100 * mean(l.map((e) => e.random))).toFixed(2),
    'med',
    (100 * med(l.map((e) => e.random))).toFixed(2),
    '| perfect',
    (100 * mean(l.map((e) => e.perfect))).toFixed(1),
    'med',
    (100 * med(l.map((e) => e.perfect))).toFixed(1),
    'worst',
    (100 * Math.max(...l.map((e) => e.perfect))).toFixed(1),
    `| hole>10%: ${l.filter((e) => e.perfect > 0.1).length} of ${l.length}, never loses to perfect: ${l.filter((e) => e.perfect === 0).length}, unbeatable: ${l.filter((e) => e.random === 0).length}`
  )
}
const compare = {
  points: (a, b) => b.w + 0.8 * b.d - a.w - 0.8 * a.d,
  losses: (a, b) => a.l - b.l || b.w - a.w,
}
for (const k of [1, 2, 3, 4, 6, 8]) {
  const groups = Array.from({ length: Math.floor(agents.length / k) }, (_, g) =>
    agents.slice(g * k, g * k + k)
  )
  if (k === 1) {
    report(
      '1 population',
      groups.map((g) => g[0])
    )
    continue
  }
  report(
    `${k} populations, the best by the exam (ceiling)`,
    groups.map(
      (g) =>
        [...g].sort(
          (a, b) =>
            a.exam.perfect + a.exam.random - b.exam.perfect - b.exam.random
        )[0]
    )
  )
  for (const [opponents, M] of [
    ['movers', 500],
    ['movers', 2000],
    ['each other', 2000],
  ])
    for (const rule of Object.keys(compare))
      report(
        `${k} populations, ${M} ${opponents}, by ${rule}`,
        groups.map((g, i) => {
          const rng = createRNG(`playoff ${k} ${i}`)
          const tally = g.map(() => ({ w: 0, d: 0, l: 0 }))
          for (let m = 0; m < M / 2; m++) {
            const opponent = opponents === 'movers' ? null : g[m % g.length]
            const test = makeTest(opponent, rng, {
              plies: 0,
              slips: opponent ? 0.25 : 1,
            })
            for (const side of [1, -1])
              g.forEach((a, j) => {
                const r = play(a, opponent, side, 0, test.luck, ['w', 'd', 'l'])
                tally[j][r]++
              })
          }
          return g[
            g
              .map((_, j) => j)
              .sort((x, y) => compare[rule](tally[x], tally[y]))[0]
          ]
        })
      )
}
