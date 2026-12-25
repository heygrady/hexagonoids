import { createRNG } from '@neat-evolution/utils'
// The other kind of search, for comparison: one network whose links are all there from the start, and only its weights change (separable CMA-ES, Ros and Hansen 2008).
import { mean } from './pilots.mjs'
import { getEnv, exam, marks, scores, wrap, layouts } from './train.mjs'
const sig = (x) => 1 / (1 + Math.exp(-x)),
  gelu = (x) =>
    0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)))
/** inputs → hidden (GELU) → outputs, or straight from inputs to outputs */
export const network = (w, inputs, hidden) => {
  const outs = 4
  if (!hidden)
    return {
      forward: (i) => {
        const o = [0, 0, 0, 0]
        for (let k = 0; k < outs; k++) {
          let s = w[inputs * 4 + k]
          for (let j = 0; j < inputs; j++) s += w[k * inputs + j] * i[j]
          o[k] = sig(s)
        }
        return o
      },
    }
  const h = new Float64Array(hidden)
  return {
    forward: (i) => {
      let p = 0
      for (let a = 0; a < hidden; a++) {
        let s = w[p++]
        for (let j = 0; j < inputs; j++) s += w[p++] * i[j]
        h[a] = gelu(s)
      }
      const o = [0, 0, 0, 0]
      for (let k = 0; k < outs; k++) {
        let s = w[p++]
        for (let a = 0; a < hidden; a++) s += w[p++] * h[a]
        o[k] = sig(s)
      }
      return o
    },
  }
}
export const trainES = async (o, seed) => {
  const started = performance.now(),
    E = await getEnv(o.env),
    inputs = layouts[o.layout]?.inputs ?? 90,
    hidden = o.hidden ?? 0,
    n = hidden ? hidden * (inputs + 1) + 4 * (hidden + 1) : 4 * (inputs + 1)
  const score = await scores[o.score ?? 'points']({ ...o }, E),
    rng = createRNG(seed),
    book = o.heroes
      ? (await import('./heroes.mjs')).heroBook(score, seed)
      : undefined,
    gauss = () =>
      Math.sqrt(-2 * Math.log(1 - rng.gen())) *
      Math.cos(2 * Math.PI * rng.gen())
  const lambda = o.population ?? 100,
    mu = lambda >> 1,
    raw = Array.from(
      { length: mu },
      (_, i) => Math.log(mu + 0.5) - Math.log(i + 1)
    ),
    W = raw.reduce((a, b) => a + b),
    w = raw.map((x) => x / W),
    mueff = 1 / w.reduce((s, x) => s + x * x, 0)
  const cs = (mueff + 2) / (n + mueff + 5),
    ds = 1 + 2 * Math.max(0, Math.sqrt((mueff - 1) / (n + 1)) - 1) + cs,
    cc = (4 + mueff / n) / (n + 4 + (2 * mueff) / n),
    c1 = (((n + 2) / 3) * 2) / ((n + 1.3) ** 2 + mueff),
    cmu = Math.min(
      1 - c1,
      (((n + 2) / 3) * 2 * (mueff - 2 + 1 / mueff)) / ((n + 2) ** 2 + mueff)
    ),
    chi = Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n))
  let m = Float64Array.from({ length: n }, () => 0),
    sigma = o.sigma ?? 1,
    ticks = 0,
    g = 0,
    examTime = 0
  const rows = [],
    C = new Float64Array(n).fill(1),
    ps = new Float64Array(n),
    pc = new Float64Array(n),
    budget = o.budget ?? 30e6,
    at = marks(o, budget)
  for (; ; g++) {
    const xs = Array.from({ length: lambda }, () => {
        const z = Float64Array.from({ length: n }, gauss)
        return { z, x: z.map((v, i) => m[i] + sigma * Math.sqrt(C[i]) * v) }
      }),
      nets = xs.map(({ x }) => wrap(o, network(x, inputs, hidden)))
    const f = await score(
      nets,
      g,
      (k) => {
        ticks += k
      },
      seed
    )
    await book?.update(nets, f, g)
    const order = f
      .map((x, i) => [x, i])
      .sort((a, b) => b[0] - a[0])
      .slice(0, mu)
      .map(([, i]) => i)
    const old = m,
      z = new Float64Array(n)
    m = new Float64Array(n)
    order.forEach((i, k) => {
      for (let j = 0; j < n; j++) {
        m[j] += w[k] * xs[i].x[j]
        z[j] += w[k] * xs[i].z[j]
      }
    })
    let norm = 0
    for (let j = 0; j < n; j++) {
      ps[j] = (1 - cs) * ps[j] + Math.sqrt(cs * (2 - cs) * mueff) * z[j]
      norm += ps[j] ** 2
    }
    norm = Math.sqrt(norm)
    const hs =
      norm / Math.sqrt(1 - (1 - cs) ** (2 * (g + 1))) / chi < 1.4 + 2 / (n + 1)
        ? 1
        : 0
    for (let j = 0; j < n; j++) {
      pc[j] =
        (1 - cc) * pc[j] +
        (hs * Math.sqrt(cc * (2 - cc) * mueff) * (m[j] - old[j])) / sigma
      let r = 0
      order.forEach((i, k) => {
        r += w[k] * ((xs[i].x[j] - old[j]) / sigma) ** 2
      })
      C[j] = (1 - c1 - cmu) * C[j] + c1 * pc[j] ** 2 + cmu * r
    }
    sigma *= Math.exp((cs / ds) * (norm / chi - 1))
    const done = ticks >= budget
    if (ticks >= at[0] || done) {
      while (ticks >= at[0]) at.shift()
      const t = performance.now(),
        mid = wrap(o, network(m, inputs, hidden)),
        e = exam(E, mid.forward, done || o.at ? 100 : 30)
      examTime += performance.now() - t
      rows.push({
        g,
        ticks,
        train: (performance.now() - started - examTime) / 1000,
        fitness: f[order[0]],
        meanFitness: mean(f),
        points: e.points,
        seconds: e.seconds,
        sigma,
        ...(o.fleet ? { weights: [...m].map((x) => +x.toFixed(3)) } : {}),
      })
      if (done)
        return {
          ...e,
          ...(book ? { heroes: book.report(E) } : {}),
          best: exam(E, nets[order[0]].forward, 100).points,
          bestG: g,
          generations: g + 1,
          trainTicks: ticks,
          links: n,
          hidden,
          wall: (performance.now() - started) / 1000,
          rows,
          weights: [...m].map((x) => +x.toFixed(4)),
          ...(o.fleet
            ? {
                last: order
                  .slice(0, 10)
                  .map((i) => [...xs[i].x].map((x) => +x.toFixed(3))),
              }
            : {}),
        }
    }
  }
}
