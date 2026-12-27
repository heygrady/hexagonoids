// node tick.mjs [--ships 30] [--rocks 48] [--at g60] [--seconds 120] [--goals miner,hunter,generalist]
// How long a tick of the overseer's world takes, at 60 a second: the pilots, and the engine. Also what a copy of the game
// costs. The time is that of this thread on a core, so that a busy machine counts less. The heroes come from project 03, see `world.mjs`.
import { fleetAt } from '../03-hexagonoids-training/fleet.mjs'
import { engine, env, rule } from '../03-hexagonoids-training/pilots.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const ships = Number(option('ships', 30))
const rocks = Number(option('rocks', 48))
const at = option('at', 'g60')
const seconds = Number(option('seconds', 120))
const goals = option('goals', 'miner,hunter,generalist').split(',')

const ME = 'player-1'
const game = engine.createGame({ seed: 'tick' })
const { state, rng } = game
engine.startOverseer(state, ME, ships, rng, rocks)
const { heroes } = at === 'rule' ? { heroes: [] } : fleetAt('1', at, goals)
let turn = 0
const pick = () => heroes[turn++ % heroes.length]
const pilots = engine.createOpponentPilots(() =>
  env.createHeroPilot(pick, rule(game), game)
)
const me = rule(game)
/** Milliseconds that this thread has had a core. */
const now = () => {
  const { user, system } = process.threadCpuUsage()
  return (user + system) / 1000
}
const flown = []
const ticked = []
const whole = []
for (let t = 0; t < seconds * 60; t++) {
  const a = now()
  const inputs = pilots(state)
  const b = now()
  inputs[ME] = me.fly(state, ME)
  const c = now()
  game.tick(inputs, 1000 / 60)
  const d = now()
  // The first seconds are slow, until the code is compiled.
  if (t < 600) continue
  flown.push(b - a)
  ticked.push(d - c)
  whole.push(b - a + d - c)
}
const row = (name, list) => {
  const sorted = list.toSorted((x, y) => x - y)
  const part = (share) =>
    sorted[Math.floor((sorted.length - 1) * share)].toFixed(3)
  console.log(
    `${name.padEnd(8)} half ${part(0.5)} ms, 95% ${part(0.95)}, 99% ${part(0.99)}, 99.9% ${part(0.999)}, most ${part(1)}`
  )
}
console.log(`${ships} ships, ${state.rocks.size} rocks, pilots ${at}`)
row('pilots', flown)
row('engine', ticked)
row('both', whole)

const before = now()
let copy
for (let i = 0; i < 2000; i++) copy = engine.copyGame(state)
const middle = now()
const size = JSON.stringify([
  ...copy.state.rocks.values(),
  ...copy.state.ships.values(),
  ...copy.state.players.values(),
]).length
for (let i = 0; i < 2000; i++) engine.startFromCopy(state, copy)
console.log(
  `a copy takes ${((middle - before) / 2000).toFixed(3)} ms, a start from it ${((now() - middle) / 2000).toFixed(3)} ms, about ${(size / 1024).toFixed(0)} kB as text`
)
