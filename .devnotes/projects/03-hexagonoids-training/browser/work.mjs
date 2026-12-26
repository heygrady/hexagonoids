import * as engine from '../../../../packages/hexagonoids-engine/dist/esm/index.js'
import * as env from '../../../../packages/hexagonoids-environment/dist/esm/index.js'
const ID = 'player-1'
const flyFirstShip = (agent, executor, seed, limit = 18000) => {
  const game = engine.createGame({ seed, useFastThrust: true }),
    { state, rng } = game
  engine.startPlayer(state, ID, rng)
  state.players.get(ID).lives = 0
  const c = { rng, memory: {}, executor, spatialQueries: game },
    inputs = {}
  let t = 0
  for (; t < limit && state.endedAt == null; t++) {
    inputs[ID] = agent(state, ID, c)
    game.tick(inputs, 33)
  }
  return t
}
// A linear pilot by hand, with all the links of a trained one: it holds fire and turns to the nearest rock.
const n = env.INPUT_COUNT,
  weights = [0, 0, -30, 30].map((turn) => {
    const w = new Float64Array(n)
    w[env.INPUTS.rockSight] = turn
    return w
  }),
  bias = [-5, 5, 0, 0],
  net = {
    forward: (inputs) =>
      weights.map((w, k) => {
        let s = bias[k]
        for (let j = 0; j < n; j++) s += w[j] * inputs[j]
        return 1 / (1 + Math.exp(-s))
      }),
  }
export const measure = (ms, name) => {
  const from = performance.now()
  let ticks = 0,
    games = 0
  while (performance.now() - from < ms) {
    ticks += flyFirstShip(env.createNeatAgent(), net, `${name}-${games++}`)
  }
  return {
    ticks,
    games,
    perSecond: (ticks / (performance.now() - from)) * 1000,
  }
}
