// node factorial.mjs <experiment>: what do the memory and the other agents add, each over both cases of
// the other? Runs are paired by seed, and the test flips the sign of whole seeds.
import { readFileSync } from 'node:fs'
const rows = readFileSync(
  new URL(`./out/${process.argv[2]}.jsonl`, import.meta.url),
  'utf8'
)
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
const cell = (name, key) =>
  new Map(rows.filter((r) => r.name === name).map((r) => [r.seed, r[key]]))
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length
let s = 5
const random = () => (s = (s * 48271) % 2147483647) / 2147483647
for (const key of ['random', 'perfect', 'rematch', 'rematchPerfect']) {
  const [none, memory, agents, both] = [
    'movers',
    'movers + memory',
    'movers + agents',
    'movers + agents + memory',
  ].map((n) => cell(n, key))
  const seeds = [...none.keys()].filter(
    (k) => memory.has(k) && agents.has(k) && both.has(k)
  )
  for (const [what, f] of [
    [
      'memory',
      (k) => (memory.get(k) - none.get(k) + both.get(k) - agents.get(k)) / 2,
    ],
    [
      'other agents',
      (k) => (agents.get(k) - none.get(k) + both.get(k) - memory.get(k)) / 2,
    ],
  ]) {
    const d = seeds.map(f)
    const m = mean(d)
    const se = Math.sqrt(
      d.reduce((a, b) => a + (b - m) ** 2, 0) / (d.length - 1) / d.length
    )
    let hits = 0
    for (let i = 0; i < 20000; i++)
      if (
        Math.abs(mean(d.map((x) => (random() < 0.5 ? x : -x)))) >=
        Math.abs(m) - 1e-12
      )
        hits++
    console.log(
      `${key.padEnd(15)} ${what.padEnd(13)} ${(100 * m).toFixed(1)} points (95% range ${(100 * (m - 2.07 * se)).toFixed(1)} to ${(100 * (m + 2.07 * se)).toFixed(1)}), p = ${(hits / 20000).toFixed(3)}, ${seeds.length} seeds`
    )
  }
}
