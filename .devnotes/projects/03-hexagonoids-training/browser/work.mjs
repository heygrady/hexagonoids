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
// The linear pilot by hand: about as strong as a trained one, and all 360 links.
const w = new Float64Array(364)
for (let c = 0; c < 8; c++) {
  const s = c < 4 ? -8 : 8
  w[2 * 90 + 2 + c * 8] = -s
  w[3 * 90 + 2 + c * 8] = s
}
w[361] = 5
const sig = (x) => 1 / (1 + Math.exp(-x)),
  net = {
    forward: (i) => {
      const o = [0, 0, 0, 0]
      for (let k = 0; k < 4; k++) {
        let s = w[360 + k]
        for (let j = 0; j < 90; j++) s += w[k * 90 + j] * i[j]
        o[k] = sig(s)
      }
      return o
    },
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
