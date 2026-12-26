// node table.mjs <experiment> [reference condition]: every condition with its average, range and spread
import { readFileSync } from 'node:fs'
const [, , name, reference, key = 'random'] = process.argv
const rows = readFileSync(
  new URL(`./out/${name}.jsonl`, import.meta.url),
  'utf8'
)
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
const by = Map.groupBy(rows, (r) => r.name)
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length
const sd = (x) =>
  Math.sqrt(x.reduce((a, b) => a + (b - mean(x)) ** 2, 0) / (x.length - 1))
const sorted = (x) => [...x].sort((a, b) => a - b)
const median = (x) => {
  const s = sorted(x)
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2
}
const f = (x) => (100 * x).toFixed(1).padStart(5)
// t for a two-sided 95% range, by degrees of freedom
const T = [
  12.7, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16,
  2.14, 2.13, 2.12, 2.11, 2.1, 2.09, 2.09, 2.08, 2.07, 2.07, 2.06, 2.06, 2.06,
  2.05, 2.05, 2.05, 2.04,
]
const t = (df) => T[Math.max(0, Math.min(T.length - 1, Math.floor(df) - 1))]
let s = 7
const random = () => (s = (s * 48271) % 2147483647) / 2147483647
const permutation = (a, b) => {
  const all = [...a, ...b]
  const real = Math.abs(mean(a) - mean(b))
  let hits = 0
  const N = 20000
  for (let k = 0; k < N; k++) {
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    if (
      Math.abs(mean(all.slice(0, a.length)) - mean(all.slice(a.length))) >=
      real - 1e-12
    )
      hits++
  }
  return hits / N
}
const ref = reference ? by.get(reference).map((r) => r[key]) : undefined
console.log(
  `${'condition'.padEnd(24)} runs  mean  median  range         | loses to perfect | links hidden species | s | difference to ${reference ?? '-'} (95% range), p`
)
for (const [n, rs] of by) {
  const x = rs.map((r) => r[key])
  let d = ''
  if (ref && n !== reference && x.length > 1) {
    const v = sd(x) ** 2 / x.length,
      w = sd(ref) ** 2 / ref.length
    const se = Math.sqrt(v + w),
      df = (v + w) ** 2 / (v ** 2 / (x.length - 1) + w ** 2 / (ref.length - 1)),
      diff = mean(x) - mean(ref)
    d = `${f(diff)} (${f(diff - t(df) * se)} to ${f(diff + t(df) * se)}) p=${permutation(x, ref).toFixed(4)}`
  }
  console.log(
    `${n.padEnd(24)} ${String(x.length).padStart(4)} ${f(mean(x))}% ${f(median(x))}% ${f(Math.min(...x))}-${f(Math.max(...x))}% | ${f(mean(rs.map((r) => r.perfect)))}%           | ${mean(
      rs.map((r) => r.links)
    )
      .toFixed(0)
      .padStart(4)} ${mean(rs.map((r) => r.hidden))
      .toFixed(1)
      .padStart(5)} ${mean(rs.map((r) => r.species))
      .toFixed(0)
      .padStart(4)}   | ${mean(rs.map((r) => r.seconds))
      .toFixed(0)
      .padStart(3)} | ${d}`
  )
}
