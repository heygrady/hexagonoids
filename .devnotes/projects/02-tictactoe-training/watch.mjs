// node watch.mjs [experiment] [condition]: how the corner opening is met, remembered and answered,
// generation by generation, in the first 24 runs of a condition. Writes out/watch-<condition>.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import {
  isMainThread,
  parentPort,
  Worker,
  workerData,
} from 'node:worker_threads'
import { after, exam, free } from './lib.mjs'
import { train } from './train.mjs'
const [experiment, name] = workerData ?? [
  process.argv[2] ?? 'confirm3',
  process.argv[3] ?? 'movers + agents + memory',
]
const E = JSON.parse(
  readFileSync(new URL('./experiments.json', import.meta.url), 'utf8')
)[experiment]
const corner = after(0, 0, 1)
if (isMainThread) {
  const jobs = Array.from({ length: 24 }, (_, i) => E.from + i)
  const all = []
  await Promise.all(
    Array.from(
      { length: 4 },
      () =>
        new Promise((resolve) => {
          const w = new Worker(new URL(import.meta.url), {
            workerData: [experiment, name],
          })
          const next = () => {
            const j = jobs.shift()
            if (j) w.postMessage(j)
            else w.terminate().then(resolve)
          }
          w.on('message', (r) => {
            all.push(r)
            next()
          })
          w.on('error', (e) => {
            console.log(e)
            resolve()
          })
          next()
        })
    )
  )
  mkdirSync(new URL('./out/', import.meta.url), { recursive: true })
  writeFileSync(
    new URL(`./out/watch-${name}.json`, import.meta.url),
    JSON.stringify(all.sort((a, b) => a.seed - b.seed))
  )
  console.log('done', all.length)
} else
  parentPort.on('message', async (seed) => {
    const gens = []
    globalThis.watch = ({ items, results, order, agents, total, o }) => {
      const first = (t) => {
        const [slip, u] = t.luck[0]
        const m = slip || !t.opponent ? free[0] : t.opponent(0)
        return m.length === 1 ? m[0] : m[Math.floor(u * m.length)]
      }
      const isCorner = items.map(
        (i) => i.side === -1 && [0, 2, 6, 8].includes(first(i.test))
      )
      const lost = (a, t) => results[t][a] === o.points[2]
      const n = (f) => items.reduce((s, i, t) => s + (f(i, t) ? 1 : 0), 0)
      const knows = agents.map((a) => {
        const m = a(corner)
        return m.length === 1 && m[0] === 4
      })
      const best = order[0]
      const knowing = order.filter((i) => knows[i])
      const k = knowing[0]
      gens.push({
        corner: n((i, t) => isCorner[t]),
        cornerOld: n((i, t) => isCorner[t] && i.old),
        old: n((i) => i.old),
        oldAgent: n((i) => i.old && i.test.opponent),
        champLost: n((i, t) => lost(best, t)),
        champCorner: n((i, t) => isCorner[t] && lost(best, t)),
        champKnows: knows[best],
        knows: knowing.length,
        rank: order.findIndex((i) => knows[i]),
        gap: k === undefined ? null : total[best] - total[k],
        kLost: k === undefined ? null : n((i, t) => lost(k, t)),
        kCorner:
          k === undefined ? null : n((i, t) => isCorner[t] && lost(k, t)),
        kRandom: k === undefined ? null : exam(agents[k]).random,
        champRandom: exam(agents[best]).random,
      })
    }
    const r = await train({ ...E.common, ...E.conditions[name] }, `run ${seed}`)
    parentPort.postMessage({ seed, random: r.random, perfect: r.perfect, gens })
  })
