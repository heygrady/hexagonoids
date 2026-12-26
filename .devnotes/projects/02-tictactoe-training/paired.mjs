// node paired.mjs <base condition> <results.jsonl...>: every condition against one, paired by seed
import { readFileSync } from 'node:fs'
const [base, ...files] = process.argv.slice(2)
const rows = files.flatMap((f) =>
  readFileSync(f, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l))
)
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length
const med = (x) => {
  x = [...x].sort((a, b) => a - b)
  const m = x.length / 2
  return x.length % 2 ? x[m | 0] : (x[m - 1] + x[m]) / 2
}
const by = Map.groupBy(rows, (r) => r.name)
const B = new Map(by.get(base).map((r) => [r.seed, r]))
const p = (d) => {
  if (!d.length) return NaN
  let h = 0
  for (let i = 0; i < 20000; i++)
    if (
      Math.abs(mean(d.map((v) => (Math.random() < 0.5 ? v : -v)))) >=
      Math.abs(mean(d)) - 1e-12
    )
      h++
  return h / 20000
}
for (const [n, x] of by) {
  const o = [n.padEnd(24), String(x.length).padStart(3)]
  for (const k of ['random', 'perfect'])
    o.push(
      k,
      (100 * mean(x.map((r) => r[k]))).toFixed(2),
      'med',
      (100 * med(x.map((r) => r[k]))).toFixed(2),
      'p',
      p(
        x.filter((r) => B.has(r.seed)).map((r) => r[k] - B.get(r.seed)[k])
      ).toFixed(4),
      '|'
    )
  o.push(
    'hole>10%:',
    x.filter((r) => r.perfect > 0.1).length,
    'never loses to perfect:',
    x.filter((r) => r.perfect === 0).length,
    'unbeatable:',
    x.filter((r) => r.random === 0).length,
    '| s',
    mean(x.map((r) => r.seconds)).toFixed(0)
  )
  console.log(o.join(' '))
}
