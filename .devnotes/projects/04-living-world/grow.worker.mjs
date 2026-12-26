// A training worker that also writes down, for each network that it scores, how many steps of the game it flew and how much
// processor time that took. The scores are the same as in the game.
import { workerData } from 'node:worker_threads'

const W = new URL('../../../packages', import.meta.url).href
const env = await import(`${W}/hexagonoids-environment/dist/esm/index.js`)
const [next, rows] = [
  new Int32Array(workerData.next),
  new Float64Array(workerData.rows),
]

env.HexagonoidsEnvironment.prototype.evaluate = function (executor, { rng }) {
  const { goal: name, games, maxTicks } = this.config
  const goal = env.GOALS[name]
  const before = process.threadCpuUsage()
  let [points, ticks] = [0, 0]
  for (let i = 0; i < games; i++) {
    const seed = rng.derive(`game:${i}`).toSeed()
    const config = { others: goal.others, spareShips: 0, maxTicks }
    const agent = env.createNeatAgent()
    const flight = env.simulateGame(agent, config, seed, executor)
    points += env.scoreFlight(goal, flight)
    ticks += flight.elapsedTicks
  }
  const { user, system } = process.threadCpuUsage(before)
  const row = 2 * Atomics.add(next, 0, 1)
  rows[row] = ticks
  rows[row + 1] = (user + system) / 1000
  return points / games
}
await import(`${W}/hexagonoids-demo/dist/esm/train.worker.js`)
