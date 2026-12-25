// The fixed players: random buttons, nothing, the arena's rule-based pilot, and pilots that see only an agent's 90 numbers.
const W = new URL('../../../packages', import.meta.url).href
export const env = await import(
  `${W}/hexagonoids-environment/dist/esm/index.js`
)
export const engine = await import(`${W}/hexagonoids-engine/dist/esm/index.js`)
// In the engine since the arena is.
const { createRulePilot } = engine
export const rulePilot = () => {
  let pilot
  return (state, id, ctx) => (pilot ??= createRulePilot(ctx.rng)).fly(state, id)
}
const near = (inp) => {
  let best = null
  for (let c = 0; c < 8; c++)
    for (let k = 0; k < 2; k++) {
      const b = 2 + c * 8 + k * 4
      if (inp[b] !== 0 && (best == null || inp[b] > inp[best])) best = b
    }
  return best
}
const aim = (thrust) => (inp) => {
  const b = near(inp)
  if (b == null) return [thrust ? 1 : 0, 0, 0, 0]
  const e = inp[b + 1]
  return [
    thrust && Math.abs(e) > 0.3 ? 1 : 0,
    Math.abs(e) < 0.06 ? 1 : 0,
    e < -0.02 ? 1 : 0,
    e > 0.02 ? 1 : 0,
  ]
}
export const players = {
  nothing: { agent: () => env.doNothingAgent },
  random: { agent: () => env.randomAgent },
  'aims, never thrusts': {
    agent: () => env.createNeatAgent(),
    executor: { forward: aim(false) },
  },
  'aims, some thrust': {
    agent: () => env.createNeatAgent(),
    executor: { forward: aim(true) },
  },
  'spins and fires': {
    agent: () => env.createNeatAgent(),
    executor: { forward: () => [0, 1, 0, 1] },
  },
  ...(createRulePilot ? { 'rule-based pilot': { agent: rulePilot } } : {}),
}
export const whole = { maxTicks: 18000, dtMs: 33, useFastThrust: true }
/** Whole games with three lives, one for each seed. */
const KEYS = ['left', 'right', 'thrust', 'fire']
export const play = ({ agent, executor }, seeds, sim = whole) =>
  seeds.map((s) => {
    const fly = agent()
    let presses = 0,
      last = {}
    // How often a key goes down: a hand cannot do that ten times a second.
    const counted = (...a) => {
      const i = fly(...a)
      for (const k of KEYS) if (i[k] && !last[k]) presses++
      last = i
      return i
    }
    const m = env.simulateGame(counted, sim, s, executor)
    m.presses = presses
    return m
  })
export const examSeeds = (n = 100, from = 0) =>
  Array.from({ length: n }, (_, i) => `exam-${from + i}`)
export const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
export const sd = (a) => {
  const m = mean(a)
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1))
}
export const summary = (ms) => {
  const a = (k) => mean(ms.map((m) => m[k])),
    alive = a('aliveFrames')
  return {
    presses: a('presses') / Math.max(1e-9, alive * 0.033),
    points: a('score'),
    se: sd(ms.map((m) => m.score)) / Math.sqrt(ms.length),
    seconds: a('timeAlive') / 1000,
    hits: a('shotsHit') / Math.max(1e-9, a('shotsFired')),
    thrust: a('thrustFrames') / alive,
    fire: a('fireFrames') / alive,
    left: a('leftFrames') / alive,
    right: a('rightFrames') / alive,
    capped: mean(ms.map((m) => +(m.elapsedTicks >= whole.maxTicks))),
    ticks: a('elapsedTicks'),
  }
}
export const line = (name, s) =>
  `${name.padEnd(26)} points ${s.points.toFixed(0).padStart(6)} ± ${s.se.toFixed(0).padStart(4)}  ${s.seconds.toFixed(0).padStart(4)} s  hits/shot ${s.hits.toFixed(2)}  thrust ${s.thrust.toFixed(2)} fire ${s.fire.toFixed(2)} left ${s.left.toFixed(2)} right ${s.right.toFixed(2)}  presses/s ${s.presses.toFixed(1)}  capped ${(100 * s.capped).toFixed(0)}%`
