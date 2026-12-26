// node average.mjs [--trials 40] <run>@<generation> ...
// How honest is "AI average" on the screen? For each pilot: what its trials say, by how much one of them is off, and how
// long one takes. A trial is that of `tryOut` in the game: alone with eight ships, in four new worlds. The rest of a line is
// what each limit of the goal takes away from the points of these flights.
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { championsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const i = words.indexOf('--trials')
const trials = i < 0 ? 40 : Number(words.splice(i, 2)[1])
useBuild('points')
const { engine, env, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const SHIPS = engine.PLAYER_STARTING_LIVES + 1

const pilots = words.map((word) => {
  const [run, generation] = word.split('@')
  const [, goal] = run.split('-')
  const { champion } = championsOf(run)
    .filter((x) => x.champion.generation <= Number(generation))
    .at(-1)
  const executor = championExecutor(algorithms.NEAT, champion)
  return [word, (game) => env.createNetworkPilot(executor, game), goal]
})
/** The same flight, as if one limit did not count. */
const WITHOUT = {
  speed: (x) => ({ ...x, hits: x.hits.map((hit) => ({ ...hit, speed: 1 })) }),
  motion: (x) => ({ ...x, timeMoving: x.timeAlive }),
  aim: (x) => ({ ...x, shotsFired: x.hits.length }),
  time: (x) => ({
    ...x,
    timeAlive: 1e6 * x.timeAlive,
    timeMoving: 1e6 * x.timeMoving,
  }),
}
const all = [['rule-based', rule, 'generalist'], ...pilots]
for (const [name, create, goal] of all) {
  const everything = []
  const began = performance.now()
  const results = Array.from({ length: trials }, (_, trial) => {
    const flights = [0, 1, 2, 3].flatMap((world) =>
      env.flyTogether([create], 8, `average-${trial}-${world}`).flat()
    )
    everything.push(...flights)
    return SHIPS * mean(flights.map(({ score }) => score))
  })
  const took = (performance.now() - began) / trials
  console.log(
    name.padEnd(28),
    mean(results).toFixed(0).padStart(6),
    `one trial is off by ${sd(results).toFixed(0)}`,
    `and takes ${took.toFixed(0)} ms.`,
    ...Object.entries(WITHOUT).map(([limit, without]) => {
      const score = (x) => env.scoreFlight(env.GOALS[goal], x)
      const part =
        mean(everything.map(score)) /
        mean(everything.map((x) => score(without(x))))
      return `${limit} -${(100 * (1 - part)).toFixed(0)}%`
    })
  )
}
