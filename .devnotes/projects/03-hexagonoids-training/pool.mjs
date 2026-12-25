// How well does each training score know who really plays well? 1) makes a pool of agents of all strengths, 2) measures them in whole games, 3) compares.
import { createRNG } from '@neat-evolution/utils'
import { fly } from './game.mjs'
import { env, mean, play, examSeeds } from './pilots.mjs'
import { train, exam } from './train.mjs'
const D = new URL(
  '../../../packages/hexagonoids-demo/dist/esm',
  import.meta.url
).href
const { buildEnvironmentOptions } = await import(
    `${D}/buildEnvironmentOptions.js`
  ),
  { loadScenarioBank } = await import(`${D}/data/scenarios.js`),
  { defaultProfile } = await import(`${D}/index.js`)
const t0 = performance.now(),
  agents = []
for (const seed of ['pool-a', 'pool-b', 'pool-c']) {
  const pick = createRNG(seed)
  await train(
    {
      start: 'full',
      startWeight: 3,
      startBias: 2,
      budget: 10e6,
      points: 1e-9,
      score: 'points',
      games: 4,
      limit: 2048,
      neat: { mutateOnlyOneLink: false, mutateLinkWeightSize: 0.4 },
      genome: { mutateOutputBiasProbability: 0.8, mutateOutputBiasSize: 1 },
      onAgents: (list, g) => {
        if (g % 4 === 0)
          for (let i = 0; i < 8; i++)
            agents.push({
              from: seed,
              g,
              x: list[Math.floor(pick.gen() * list.length)],
            })
      },
    },
    seed
  )
}
console.log(
  agents.length,
  'agents',
  ((performance.now() - t0) / 1000).toFixed(0),
  's'
)
const truth = agents.map(({ x }) => exam(env, x.forward, 60, 5000).points)
console.log(
  'true points, sorted',
  [...truth]
    .sort((a, b) => a - b)
    .filter((_, i) => i % 8 === 0)
    .map((x) => x.toFixed(0))
    .join(' '),
  ((performance.now() - t0) / 1000).toFixed(0),
  's'
)
const rank = (xs) => {
  const o = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]),
    r = []
  for (let i = 0; i < o.length;) {
    let j = i
    while (j < o.length && o[j][0] === o[i][0]) j++
    for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2
    i = j
  }
  return r
}
const corr = (a, b) => {
  const x = rank(a),
    y = rank(b),
    m = (x.length - 1) / 2
  let p = 0,
    q = 0,
    s = 0
  x.forEach((v, i) => {
    p += (v - m) * (y[i] - m)
    q += (v - m) ** 2
    s += (y[i] - m) ** 2
  })
  return p / Math.sqrt(q * s)
}
const bank = await loadScenarioBank(),
  base = buildEnvironmentOptions(defaultProfile.config, bank),
  open = {
    ...base.gateConfig,
    actionGateFloor: 1,
    turnGateFloor: 1,
    throttleGateFloor: 1,
    turnBiasGateFloor: 1,
  }
const today = (o) => {
  const E = env.createEnvironment({ ...base, ...o })
  return (x, s) => {
    let n = 0
    const f = E.evaluate(
      {
        forward: (i) => {
          n++
          return x.forward(i)
        },
      },
      { rng: createRNG(s) }
    )
    return [f, n]
  }
}
const points =
  (games, limit, lives, of = (r) => r.points) =>
  (x, s) => {
    let n = 0
    const f = mean(
      Array.from({ length: games }, (_, i) => {
        const r = fly(env.createNeatAgent(), x, `${s}:${i}`, { limit, lives })
        n += r.ticks
        return of(r)
      })
    )
    return [f, n]
  }
const list = {
  "today's score": today({}),
  "today's, without the gates": today({ gateConfig: open }),
  'only its scenarios, no gates': today({
    gateConfig: open,
    fullGameWeight: 0,
    curriculumWeight: 0,
    scenarioWeight: 1,
  }),
  'only its games, no gates': today({
    gateConfig: open,
    fullGameWeight: 1,
    curriculumWeight: 0,
    scenarioWeight: 0,
  }),
  'only its curriculum, no gates': today({
    gateConfig: open,
    fullGameWeight: 0,
    curriculumWeight: 1,
    scenarioWeight: 0,
  }),
  'points, 1 whole game': points(1, 18000),
  'points, 2 whole games': points(2, 18000),
  'points, 4 whole games': points(4, 18000),
  'points, 2 x 68 s': points(2, 2048),
  'points, 4 x 68 s': points(4, 2048),
  'points, 8 x 68 s': points(8, 2048),
  'points, 8 x 34 s': points(8, 1024),
  'points, 16 x 17 s': points(16, 512),
  'points of the first ship, 4 games': points(4, 18000, 0),
  'points of the first ship, 8 games': points(8, 18000, 0),
  'points of the first ship, 16 games': points(16, 18000, 0),
  'seconds alive, 4 whole games': points(4, 18000, undefined, (r) => r.ticks),
}
const top = truth
  .map((x, i) => [x, i])
  .sort((a, b) => b[0] - a[0])
  .slice(0, truth.length / 3)
  .map(([, i]) => i)
for (const [name, f] of Object.entries(list)) {
  const c = [],
    t = []
  let n = 0
  for (let k = 0; k < 4; k++) {
    const r = agents.map(({ x }) => f(x, `pack-${k}`))
    n += mean(r.map((y) => y[1])) / 4
    const v = r.map((y) => y[0])
    c.push(corr(v, truth))
    t.push(
      corr(
        top.map((i) => v[i]),
        top.map((i) => truth[i])
      )
    )
  }
  console.log(
    name.padEnd(34),
    'agrees with true strength',
    mean(c).toFixed(2),
    ' among the best third',
    mean(t).toFixed(2),
    ' ticks for each agent',
    n.toFixed(0)
  )
}
// Are some game seeds harder than others for everybody? Share of the differences in points that comes from the seed.
const good = top.slice(0, 20),
  seeds = examSeeds(40, 9000),
  M = good.map((i) =>
    play(
      {
        agent: () => env.createNeatAgent(),
        executor: { forward: agents[i].x.forward },
      },
      seeds
    ).map((m) => m.score)
  )
const all = mean(M.flat()),
  rowM = M.map(mean),
  colM = seeds.map((_, j) => mean(M.map((r) => r[j]))),
  R = good.length,
  C = seeds.length
const ssA = C * rowM.reduce((s, x) => s + (x - all) ** 2, 0),
  ssS = R * colM.reduce((s, x) => s + (x - all) ** 2, 0),
  ssT = M.flat().reduce((s, x) => s + (x - all) ** 2, 0),
  ssE = ssT - ssA - ssS,
  mE = ssE / ((R - 1) * (C - 1)),
  vS = Math.max(0, (ssS / (C - 1) - mE) / R),
  vA = Math.max(0, (ssA / (R - 1) - mE) / C)
console.log(
  'where differences in points come from: the agent',
  ((100 * vA) / (vA + vS + mE)).toFixed(0) + '%, the seed',
  ((100 * vS) / (vA + vS + mE)).toFixed(0) + '%, luck',
  ((100 * mE) / (vA + vS + mE)).toFixed(0) + '%'
)
