import { createRNG } from '@neat-evolution/utils'
import { fly } from './game.mjs'
import { mean, engine } from './pilots.mjs'
// More ways to score, and more ways to show the game to a network.
import { addScore, getBank } from './train.mjs'
const D = new URL(
  '../../../packages/hexagonoids-demo/dist/esm',
  import.meta.url
).href
const { buildEnvironmentOptions } = await import(
    `${D}/buildEnvironmentOptions.js`
  ),
  { defaultProfile } = await import(`${D}/index.js`)
const open = {
  ...defaultProfile.config.gateConfig,
  actionGateFloor: 1,
  turnGateFloor: 1,
  throttleGateFloor: 1,
  turnBiasGateFloor: 1,
}
const freshSeeds = (o, seed, g, n = o.games ?? 4) =>
  Array.from({ length: n }, (_, i) => `${seed}:g${g}:${i}`)
const relative = (f) => {
  const m = mean(f)
  return f.map((x) => (m > 0 ? x / m : 1))
}

// Today's score with some parts changed (o.profile), and without the gates
addScore('today, no gates', async (o, E) => {
  const base = buildEnvironmentOptions(
      { ...defaultProfile.config, ...o.profile },
      await getBank()
    ),
    env = E.createEnvironment({
      ...base,
      gateConfig: { ...base.gateConfig, ...open },
    })
  return (agents, g, use, seed) =>
    agents.map((x) => {
      let n = 0
      const f = env.evaluate(
        {
          forward: (i) => {
            n++
            return x.forward(i)
          },
        },
        { rng: createRNG(`${seed}:g${g + 1}:s0`) }
      )
      use(n)
      return f
    })
})

// Points in games, and next to it today's scenarios and curriculum, each against the average of the generation. Weights as today: 0.6, 0.3 and 0.1.
addScore('points+scenarios+curriculum', async (o, E) => {
  const base = buildEnvironmentOptions(defaultProfile.config, await getBank()),
    part = (k) =>
      E.createEnvironment({
        ...base,
        gateConfig: { ...base.gateConfig, ...open },
        scenarioWeight: 0,
        fullGameWeight: 0,
        curriculumWeight: 0,
        [k]: 1,
      }),
    S = part('scenarioWeight'),
    C = part('curriculumWeight')
  return (agents, g, use, seed) => {
    const run = (env) =>
      relative(
        agents.map((x) => {
          let n = 0
          const f = env.evaluate(
            {
              forward: (i) => {
                n++
                return x.forward(i)
              },
            },
            { rng: createRNG(`${seed}:g${g + 1}:s0`) }
          )
          use(n)
          return f
        })
      )
    const p = relative(
        agents.map((x) =>
          mean(
            freshSeeds(o, seed, g).map((s) => {
              const r = fly(E.createNeatAgent(), x, s, {
                limit: o.limit ?? 2048,
                lives: o.lives,
              })
              use(r.ticks)
              return r.points
            })
          )
        )
      ),
      a = run(S),
      b = run(C)
    return p.map((v, i) => 0.6 * v + 0.3 * a[i] + 0.1 * b[i])
  }
})

// Half of the games are new. The other half are games in which the best agents of earlier generations did badly, against what they do on average.
addScore('hard seeds come back', async (o, E) => {
  let hard = []
  return (agents, g, use, seed) => {
    const games = o.games ?? 4,
      pick = createRNG(`${seed}:hard:${g}`),
      old = []
    while (old.length < Math.min(games >> 1, hard.length)) {
      const s = hard[Math.floor(pick.gen() * hard.length)].s
      if (!old.includes(s)) old.push(s)
    }
    const seeds = [...old, ...freshSeeds(o, seed, g, games - old.length)],
      M = agents.map((x) =>
        seeds.map((s) => {
          const r = fly(E.createNeatAgent(), x, s, {
            limit: o.limit ?? 2048,
            lives: o.lives,
          })
          use(r.ticks)
          return r.points
        })
      )
    const f = M.map(mean),
      top = f
        .map((x, i) => [x, i])
        .sort((a, b) => b[0] - a[0])
        .slice(0, 10)
        .map(([, i]) => i)
    hard = hard.filter((h) => !seeds.includes(h.s) && g - h.g < 20)
    const each = seeds
      .map((s, k) => ({ s, g, bad: mean(top.map((i) => M[i][k])) }))
      .sort((a, b) => a.bad - b.bad)
    hard.push(...each.slice(0, Math.max(1, games >> 1)))
    hard = hard.slice(-20)
    return f
  }
})

// Half of the time in moments shortly before a good agent crashed: the game as it was `rewind` ticks before, for everybody, until the next crash or `short` ticks.
addScore('moments before crashes come back', async (o, E) => {
  let moments = []
  const rewind = o.rewind ?? 90,
    short = o.short ?? 300
  return (agents, g, use, seed) => {
    const pick = createRNG(`${seed}:moments:${g}`),
      n = moments.length ? (o.moments ?? 12) : 0,
      starts = Array.from(
        { length: n },
        () => moments[Math.floor(pick.gen() * moments.length)]
      )
    const whole = relative(
      agents.map((x) =>
        mean(
          freshSeeds(o, seed, g).map((s) => {
            const r = fly(E.createNeatAgent(), x, s, {
              limit: o.limit ?? 2048,
              lives: o.lives,
            })
            use(r.ticks)
            return r.points
          })
        )
      )
    )
    const parts = starts.length
      ? relative(
          agents.map((x) =>
            mean(
              starts.map((m, i) => {
                const r = fly(E.createNeatAgent(), x, `${seed}:${g}:m${i}`, {
                  limit: short,
                  lives: 0,
                  from: (s) => {
                    const game = E.restoreSnapshot(m, s)
                    return game
                  },
                })
                use(r.ticks)
                return r.points + (o.alive ?? 1) * r.alive
              })
            )
          )
        )
      : null
    const f = parts ? whole.map((x, i) => (x + parts[i]) / 2) : whole
    // the five best fly one more game, and leave the moments before their crashes
    const top = f
      .map((x, i) => [x, i])
      .sort((a, b) => b[0] - a[0])
      .slice(0, 5)
      .map(([, i]) => i)
    for (const i of top) {
      const s = `${seed}:g${g}:own${i}`,
        a = E.createNeatAgent()
      const game = engine.createGame({ seed: s, useFastThrust: true })
      engine.startPlayer(game.state, 'player-1', game.rng)
      const c = {
          rng: game.rng,
          memory: {},
          executor: agents[i],
          spatialQueries: game,
        },
        ring = []
      let t = 0,
        alive = true
      for (; t < (o.limit ?? 2048) && game.state.endedAt == null; t++) {
        const p = game.state.players.get('player-1')
        if (p.alive && t % 15 === 0) {
          ring.push([t, E.captureSnapshot(game.state, 'player-1')])
          if (ring.length > 12) ring.shift()
        }
        if (!p.alive && alive) {
          const m = ring.find(([k]) => k >= t - rewind)
          if (m) moments.push(m[1])
          ring.length = 0
        }
        alive = p.alive
        game.tick({ 'player-1': a(game.state, 'player-1', c) }, 33)
      }
      use(t)
    }
    moments = moments.slice(-(o.keep ?? 100))
    return f
  }
})

// Points that say more about how it flies: each shot costs `o.shot` points, and with `o.moving` only the points count that it makes at a fifth of the top speed or faster.
addScore(
  'style',
  async (o, E) => (agents, g, use, seed) =>
    agents.map((x) =>
      mean(
        freshSeeds(o, seed, g).map((s) => {
          const r = fly(E.createNeatAgent(), x, s, {
            limit: o.limit ?? 18000,
            lives: o.lives,
          })
          use(r.ticks)
          return (o.moving ? r.moving : r.points) - (o.shot ?? 0) * r.shots
        })
      )
    )
)
