// node product-table.mjs <results.jsonl...>: the table of what product.mjs wrote
import { readFileSync } from 'node:fs'
const rows = process.argv.slice(2).flatMap((f) =>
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
const line = (label, e) =>
  console.log(
    label.padEnd(30),
    `${e.length} agents | random ${(100 * mean(e.map((x) => x[0]))).toFixed(2)}% med ${(100 * med(e.map((x) => x[0]))).toFixed(2)}% worst ${(100 * Math.max(...e.map((x) => x[0]))).toFixed(1)}% | perfect ${(100 * mean(e.map((x) => x[1]))).toFixed(1)}% med ${(100 * med(e.map((x) => x[1]))).toFixed(1)}% worst ${(100 * Math.max(...e.map((x) => x[1]))).toFixed(1)}% | over 10% to perfect ${e.filter((x) => x[1] > 0.1).length} | never loses to perfect ${e.filter((x) => x[1] === 0).length} | unbeatable ${e.filter((x) => x[0] === 0).length} | average result against random ${mean(e.map((x) => x[2])).toFixed(3)}`
  )
for (const [name, r] of Map.groupBy(rows, (x) => x.algorithm)) {
  console.log(
    `\n${name}: ${mean(r.map((x) => x.seconds)).toFixed(0)} s a run, saved ${(mean(r.map((x) => x.bytes)) / 1e6).toFixed(1)} MB`
  )
  r[0].curve.forEach((_, i) =>
    line(
      `4 populations, generation ${r[0].curve[i][0]}`,
      r.map((x) => x.curve[i].slice(1, 4))
    )
  )
  line(
    '1 population, last champion',
    r.flatMap((x) => x.alone)
  )
}
