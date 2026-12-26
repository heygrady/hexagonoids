// What does it pay to stand still? node still.mjs [games=200]: points with and without thrust, in Play and in the arena
import { engine, env, mean, players, rulePilot, sd } from './pilots.mjs'
import { hands } from './train.mjs'
const n = +(process.argv[2] ?? 200),
  games = Array.from({ length: n }, (_, i) => `still-${i}`)
/** Sees what an agent sees, and presses the keys that `decide` returns. */
const seeing = (decide, slow) => () => {
  const agent = env.createNeatAgent(),
    pilot = slow ? hands(agent) : agent
  return (state, id, c) =>
    pilot(state, id, { ...c, executor: { forward: decide } })
}
/** Holds fire, and turns to the nearest rock when that is off by more than 20 degrees. */
const spray = (thrust) => (input) => {
  let near
  for (let b = 2; b < 66; b += 4)
    if (input[b] !== 0 && (near === undefined || input[b] > input[near]))
      near = b
  if (near === undefined) return [thrust ? 1 : 0, 0, 0, 0]
  const e = input[near + 1],
    edge = 20 / 180
  return [
    thrust && Math.abs(e) > 0.3 ? 1 : 0,
    1,
    e < -edge ? 1 : 0,
    e > edge ? 1 : 0,
  ]
}
const pilots = {
  'exact aim, never moves': seeing(
    players['aims, never thrusts'].executor.forward
  ),
  'slow hands, holds fire, never moves': seeing(spray(false), true),
  'slow hands, holds fire, thrusts': seeing(spray(true), true),
  'rule-based': rulePilot,
  'rule-based, no thrust key': () => {
    const fly = rulePilot()
    return (...a) => ({ ...fly(...a), thrust: false })
  },
  'holds left and fire': () => () => ({
    left: true,
    right: false,
    thrust: false,
    fire: true,
  }),
}
const arena = (create, seed) => {
  const game = engine.createGame({ seed, useFastThrust: true }),
    { state, rng } = game,
    id = 'player-1'
  engine.startArena(state, id, 4, rng)
  const fly = create(),
    others = engine.createOpponentPilots(() => engine.createRulePilot(rng)),
    context = { rng, memory: {}, spatialQueries: game }
  for (let t = 0; state.endedAt == null && t < 18000; t++) {
    const inputs = others(state)
    inputs[id] = fly(state, id, context)
    game.tick(inputs, 33)
  }
  return state.players.get(id).score
}
const modes = {
  Play: (create, seed) => env.simulateGame(create(), {}, seed).score,
  Arena: arena,
}
for (const [mode, score] of Object.entries(modes))
  for (const [name, create] of Object.entries(pilots)) {
    const p = games.map((seed) => score(create, seed))
    console.log(
      `${mode.padEnd(6)} ${name.padEnd(38)} ${mean(p).toFixed(0).padStart(6)} ± ${((2 * sd(p)) / Math.sqrt(n)).toFixed(0)}`
    )
  }
