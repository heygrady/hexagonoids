// Do pilots with different goals fly differently? The share of moments in which two pilots press the same buttons, with the same goal and with different goals.
import { readFileSync } from 'node:fs'
import { network } from './es.mjs'
import { fly } from './game.mjs'
import { mean } from './pilots.mjs'
import { getEnv } from './train.mjs'
const x = process.argv[2] ?? 'style',
  rows = readFileSync(new URL(`out/${x}.jsonl`, import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l)),
  names = [...new Set(rows.map((r) => r.name))],
  E = await getEnv('hands')
const by = Object.fromEntries(
    names.map((n) => [
      n,
      rows
        .filter((r) => r.name === n)
        .slice(0, 6)
        .map((r) => network(r.weights, 90, 0)),
    ])
  ),
  moments = []
let k = 0
for (const n of names)
  for (const net of by[n]) {
    let c = 0
    fly(
      E.createNeatAgent(),
      {
        forward: (i) => {
          if (c++ % 25 === 0 && i.some((v, j) => j > 1 && j < 66 && v !== 0))
            moments.push([...i])
          return net.forward(i)
        },
      },
      'm' + k++,
      { limit: 5000 }
    )
  }
const keys = (net) =>
    moments.map((i) => {
      const o = net.forward(i)
      return o.reduce((s, v, j) => s + (v > 0.75 ? 1 << j : 0), 0)
    }),
  K = Object.fromEntries(names.map((n) => [n, by[n].map(keys)]))
console.log(moments.length, 'moments')
for (const a of names)
  console.log(
    a.padEnd(42),
    names
      .map((b) => {
        const v = []
        K[a].forEach((p, i) =>
          K[b].forEach((q, j) => {
            if (a !== b || i < j) v.push(mean(p.map((y, m) => +(y === q[m]))))
          })
        )
        return (100 * mean(v)).toFixed(0).padStart(4) + '%'
      })
      .join(' ')
  )
