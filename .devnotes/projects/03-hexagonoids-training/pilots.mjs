// The built packages, and pilots that never learn. A pilot is made for a game: `create(game)`. `PACKAGES` can name a
// folder with another build, to compare two versions, or to go on training while the packages are built again.
const W =
  process.env.PACKAGES ?? new URL('../../../packages', import.meta.url).href
export const env = await import(
  `${W}/hexagonoids-environment/dist/esm/index.js`
)
export const engine = await import(`${W}/hexagonoids-engine/dist/esm/index.js`)
export const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
export const sd = (a) => {
  const m = mean(a)
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1))
}

/** A network, or anything with a `forward`, as a pilot. Without `hands` it has those of the game. */
export const network = (executor, hands) => (game) =>
  env.createNetworkPilot(executor, game, hands)
export const rule = (game) => engine.createRulePilot(game.rng)
/** A trigger and an aim as good as the ship's. */
const FREE = { shotPause: 0, aimError: 0 }
const { rockSight, shipSight } = env.INPUTS,
  /** Turns to what it aims at, and holds fire. It never moves. It sees only what an agent sees. */
  gun = (input) => {
    const [turn, ship] = [input[rockSight], input[shipSight]],
      // In the arena it takes whichever needs the smaller turn.
      to = ship !== 0 && Math.abs(ship) < Math.abs(turn) ? ship : turn
    return [0, 1, to < -0.05 ? 1 : 0, to > 0.05 ? 1 : 0]
  }
export const still = {
  'holds fire, never moves': network({ forward: gun }, FREE),
  'the same, with the hands of an agent': network({ forward: gun }),
  'holds left and fire': () => ({
    fly: () => ({ left: true, right: false, thrust: false, fire: true }),
  }),
  'rule-based, no thrust key': (game) => {
    const pilot = rule(game)
    return {
      fly: (state, id) => ({ ...pilot.fly(state, id), thrust: false }),
    }
  },
}
