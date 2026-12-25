// Does one Glicko-2 update from equal ratings say more than counting points?
import { createRequire } from 'node:module'
const { Glicko2 } = createRequire(
  new URL('../../../packages/tournament-strategy/package.json', import.meta.url)
)('glicko2')
let s = 11
const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647
const N = 100
const strength = Array.from({ length: N }, () => 4 * rnd() - 2)
const rank = (x) => {
  const o = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])
  const r = Array(x.length)
  for (let i = 0; i < o.length;) {
    let j = i
    while (j < o.length && Math.abs(o[j][0] - o[i][0]) < 1e-9) j++
    for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2
    i = j
  }
  return r
}
const corr = (a, b) => {
  const x = rank(a),
    y = rank(b),
    m = (N - 1) / 2
  let p = 0,
    q = 0,
    r = 0
  for (let i = 0; i < N; i++) {
    p += (x[i] - m) * (y[i] - m)
    q += (x[i] - m) ** 2
    r += (y[i] - m) ** 2
  }
  return p / Math.sqrt(q * r)
}
const play = (i, j) => {
  const p = 1 / (1 + Math.exp(strength[j] - strength[i]))
  const u = rnd()
  return u < p * 0.8 ? 1 : u < p * 0.8 + 0.2 ? 0.5 : 0
}
const total = {
  equal: 0,
  points: 0,
  once: 0,
  rounds: 0,
  swissPoints: 0,
  swissOnce: 0,
  swissRounds: 0,
}
const T = 40
for (let t = 0; t < T; t++) {
  for (const swiss of [false, true]) {
    const g1 = new Glicko2({ tau: 0.5, rating: 1500, rd: 350, vol: 0.06 }),
      g2 = new Glicko2({ tau: 0.5, rating: 1500, rd: 350, vol: 0.06 })
    const p1 = strength.map(() => g1.makePlayer()),
      p2 = strength.map(() => g2.makePlayer())
    const points = Array(N).fill(0),
      all = [],
      met = strength.map(() => new Set())
    for (let r = 0; r < 14; r++) {
      const order = [...Array(N).keys()]
        .map((i) => [i, swiss ? points[i] + rnd() * 1e-3 : rnd()])
        .sort((a, b) => b[1] - a[1])
        .map((x) => x[0])
      const left = new Set(order),
        round = []
      for (const i of order) {
        if (!left.has(i)) continue
        left.delete(i)
        const j = [...left].find((k) => !met[i].has(k)) ?? [...left][0]
        left.delete(j)
        met[i].add(j)
        met[j].add(i)
        const x = play(i, j)
        points[i] += x
        points[j] += 1 - x
        all.push([p1[i], p1[j], x])
        round.push([p2[i], p2[j], x])
      }
      g2.updateRatings(round)
    }
    g1.updateRatings(all)
    const once = p1.map((p) => p.getRating()),
      rounds = p2.map((p) => p.getRating())
    if (!swiss) {
      total.equal += corr(points, once)
      total.points += corr(points, strength)
      total.once += corr(once, strength)
      total.rounds += corr(rounds, strength)
    } else {
      total.swissPoints += corr(points, strength)
      total.swissOnce += corr(once, strength)
      total.swissRounds += corr(rounds, strength)
    }
  }
}
for (const k in total) total[k] = +(total[k] / T).toFixed(3)
console.log(
  '100 made-up players with known strength, 14 games each, average of',
  T
)
console.log(
  'random pairing: rank agreement of one Glicko update with plain points',
  total.equal
)
console.log(
  'agreement with true strength, random pairing: points',
  total.points,
  '| Glicko once',
  total.once,
  '| Glicko each round',
  total.rounds
)
console.log(
  'agreement with true strength, Swiss pairing:  points',
  total.swissPoints,
  '| Glicko once',
  total.swissOnce,
  '| Glicko each round',
  total.swissRounds
)
