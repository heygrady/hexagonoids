// node table.mjs <experiment> ["row to compare with"]: average, lowest and highest run, and the chance of such a difference by luck (Welch's t test)
import { readFileSync } from 'node:fs'
const [name, base] = process.argv.slice(2),
  rows = readFileSync(new URL(`./out/${name}.jsonl`, import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l)),
  by = {}
for (const r of rows) (by[r.name] ??= []).push(r)
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length,
  v = (a) => {
    const m = mean(a)
    return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)
  }
const lg = (x) => {
  const c = [
    76.18009172947146, -86.50532032941678, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ]
  let y = x,
    t = x + 5.5
  t -= (x + 0.5) * Math.log(t)
  let s = 1.000000000190015
  for (const k of c) s += k / ++y
  return -t + Math.log((Math.sqrt(2 * Math.PI) * s) / x)
}
const beta = (x, a, b) => {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const f = Math.exp(
    lg(a + b) - lg(a) - lg(b) + a * Math.log(x) + b * Math.log(1 - x)
  )
  const cf = (x, a, b) => {
    let c = 1,
      d = 1 / Math.max(1e-300, 1 - ((a + b) * x) / (a + 1)),
      h = d
    for (let m = 1; m < 200; m++) {
      let n = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m))
      d = 1 / (1 + n * d)
      c = 1 + n / c
      h *= d * c
      n = (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))
      d = 1 / (1 + n * d)
      c = 1 + n / c
      const e = d * c
      h *= e
      if (Math.abs(e - 1) < 1e-10) break
    }
    return h
  }
  return x < (a + 1) / (a + b + 2)
    ? (f * cf(x, a, b)) / a
    : 1 - (f * cf(1 - x, b, a)) / b
}
export const welch = (a, b) => {
  const p = v(a) / a.length,
    q = v(b) / b.length,
    t = (mean(a) - mean(b)) / Math.sqrt(p + q),
    df = (p + q) ** 2 / (p ** 2 / (a.length - 1) + q ** 2 / (b.length - 1))
  return beta(df / (df + t * t), df / 2, 0.5)
}
const pick = (n, k) => by[n].map((r) => r[k]),
  f = (x, d = 0) => x.toFixed(d)
for (const n of Object.keys(by).sort(
  (a, b) => mean(pick(b, 'points')) - mean(pick(a, 'points'))
)) {
  const p = pick(n, 'points').sort((a, b) => a - b),
    m = (k) => mean(pick(n, k))
  console.log(
    `${n.padEnd(34)} ${String(p.length).padStart(2)} runs  points ${f(mean(p)).padStart(6)} (${f(p[0])} to ${f(p.at(-1))}, middle ${f(p[p.length >> 1])})  ${f(m('seconds'))} s  hits ${f(m('hits'), 2)} thrust ${f(m('thrust'), 2)} fire ${f(m('fire'), 2)} L ${f(m('left'), 2)} R ${f(m('right'), 2)}  best-ever ${f(m('best'))}${rows[0].rematch === undefined ? '' : ` rematch ${f(mean(by[n].map((r) => r.rematch ?? r.points)))}`}  gens ${f(m('generations'))} links ${f(m('links'))} hidden ${f(m('hidden'), 1)}  ${f(m('wall'))} s` +
      (base && n !== base
        ? `  p ${welch(pick(n, 'points'), pick(base, 'points')).toPrecision(2)}`
        : '')
  )
}
