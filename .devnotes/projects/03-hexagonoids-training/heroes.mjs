import { createRNG } from '@neat-evolution/utils'
import { mean } from './pilots.mjs'
// Three ways to keep a list of the ten best pilots while a population trains. They only look on: they do not change the search.
import { exam } from './train.mjs'
const rng = createRNG('probe'),
  probe = Array.from({ length: 5 }, () =>
    Array.from({ length: 90 }, () => rng.gen() * 2 - 1)
  ),
  key = (x) => probe.map((i) => [...x.forward(i)].join()).join()
const ten = (list) => {
  const seen = new Set()
  return list
    .sort((a, b) => b.score - a.score)
    .filter((h) => !seen.has(h.key) && seen.add(h.key))
    .slice(0, 10)
}
export const heroBook = (score, seed) => {
  let ever = [],
    latest = [],
    again = [],
    extra = 0
  return {
    update: async (nets, fitness, g) => {
      const best = ten(
        fitness
          .map((s, i) => ({ score: s, i }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 20)
          .map(({ score: s, i }) => ({
            score: s,
            sum: s,
            n: 1,
            g,
            key: key(nets[i]),
            net: nets[i],
          }))
      )
      ever = ten([...ever, ...best.map((h) => ({ ...h }))])
      latest = best
      if (again.length) {
        const f = await score(
          again.map((h) => h.net),
          g,
          (n) => {
            extra += n
          },
          seed
        )
        again.forEach((h, i) => {
          h.sum += f[i]
          h.n++
          h.score = h.sum / h.n
        })
      }
      again = ten([...again, ...best.map((h) => ({ ...h }))])
    },
    report: (E, n = 40) => ({
      extra,
      ...Object.fromEntries(
        Object.entries({ ever, latest, again }).map(([k, l]) => {
          const p = l.map((h) => exam(E, h.net.forward, n, 40000).points)
          return [
            k,
            {
              points: mean(p),
              low: Math.min(...p),
              high: Math.max(...p),
              said: mean(l.map((h) => h.score)),
              g: mean(l.map((h) => h.g)),
              n: mean(l.map((h) => h.n)),
            },
          ]
        })
      ),
    }),
  }
}
