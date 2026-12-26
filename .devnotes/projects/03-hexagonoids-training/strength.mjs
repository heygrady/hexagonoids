// node strength.mjs [goals] [seeds] [populations]
// The numbers of the app's `fleet.ts`. What the rule-based pilot scores for each goal, in averages of eight games as training
// takes them, and how they spread. And the part of a champion's training score that it reaches again in other games.
import { fleetAt } from './fleet.mjs'
import { engine, env, mean } from './pilots.mjs'

const [
  ,
  ,
  goals = 'hunter,miner,generalist',
  seeds = '1,2,3',
  populations = goals,
] = process.argv
const [AVERAGES, GAMES, FRESH] = [160, 8, 24]

const rule = (state, id, { memory, rng }) => {
  memory.pilot ??= engine.createRulePilot(rng)
  return memory.pilot.fly(state, id)
}

for (const [i, name] of goals.split(',').entries()) {
  const goal = env.GOALS[name]
  const config = { others: goal.others, spareShips: 0 }
  const averages = Array.from({ length: AVERAGES }, (_, i) =>
    mean(
      Array.from({ length: GAMES }, (_, k) =>
        env.scoreFlight(goal, env.simulateGame(rule, config, `rule-${i}-${k}`))
      )
    )
  )
  const average = mean(averages)
  const spread = Math.sqrt(
    (AVERAGES / (AVERAGES - 1)) * mean(averages.map((x) => (x - average) ** 2))
  )

  const parts = seeds.split(',').map((seed) => {
    const all = fleetAt(seed, 'all', [populations.split(',')[i]])
    const some = all.champions.filter(
      ({ generation }) => generation >= 10 && generation % 5 === 0
    )
    const fresh = some.map(({ executor }) =>
      mean(
        Array.from({ length: FRESH }, (_, k) =>
          env.flyForGoal(executor, goal, `fresh-${k}`)
        )
      )
    )
    return mean(fresh) / mean(some.map(({ fitness }) => fitness))
  })
  console.log(
    `${name}: rule-based ${average.toFixed(0)}, spread ${spread.toFixed(0)} | champions keep ${parts.map((x) => x.toFixed(2)).join(' ')}, ${mean(parts).toFixed(2)} together`
  )
}
