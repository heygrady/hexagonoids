// node train.mjs <variant> <goal> <seed> <generations, or 3600s of computing>
// Trains one population in this thread, and goes on from where the last call for it stopped. Each tenth generation goes to
// out/<variant>-<goal>-<seed>.jsonl: the champion and the computing time until then, and at times a look at the whole
// population. The time is what a free core would need, whatever else the computer does.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'

import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { createRNG } from '@neat-evolution/utils'

import { useBuild, VARIANTS } from './variants.mjs'

const [, , variant, goal, seed, until] = process.argv
const { build, options } = VARIANTS[variant]
useBuild(build)
const { env, rule } = await import('../../03-hexagonoids-training/pilots.mjs')
const { createTraining } = await import(
  `${process.env.PACKAGES}/hexagonoids-demo/dist/esm/index.js`
)
const { lookAt } = await import('./population.mjs')
const folder = new URL('../out/', import.meta.url)
mkdirSync(folder, { recursive: true })
const name = `${variant}-${goal}-${seed}`
const state = new URL(`${name}.json`, folder)
const file = new URL(`${name}.jsonl`, folder)
const before = existsSync(state)
  ? JSON.parse(readFileSync(state, 'utf8'))
  : { seconds: 0 }
const done = before.checkpoint?.generation ?? 0
// Without what came after the last checkpoint, when a call was stopped.
const lines = existsSync(file)
  ? readFileSync(file, 'utf8').trim().split('\n')
  : []
writeFileSync(
  file,
  lines
    .filter(
      (line) => line !== '' && JSON.parse(line).champion.generation <= done
    )
    .map((line) => `${line}\n`)
    .join('')
)

const computing = () => {
  const { user, system } = process.cpuUsage()
  return (user + system) / 1e6
}
/** The same work every time: how slow is this core just now? On a free fast core it takes 0.1 seconds. */
const yardstick = () => {
  const began = computing()
  for (let i = 0; i < YARDSTICK; i++)
    env.simulateGame(
      (game, id, { memory, rng }) => {
        memory.pilot ??= rule({ rng })
        return memory.pilot.fly(game, id)
      },
      { others: 2, spareShips: 0, maxTicks: 400 },
      `yardstick-${i}`
    )
  return (computing() - began) / 0.1
}
const YARDSTICK = 40
for (let i = 0; i < 10; i++) yardstick()

let { seconds } = before
let slowness = yardstick()
let since = computing()
const algorithm = algorithms.NEAT
const onGeneration = ({ number, champion }) => {
  if (number % 10 !== 0 && number > 5) return
  const took = computing() - since
  const now = yardstick()
  seconds += (2 * took) / (slowness + now)
  slowness = now
  const look =
    number % 50 === 0 || number === 1
      ? { look: lookAt(session.population, algorithm, goal) }
      : {}
  appendFileSync(file, `${JSON.stringify({ seconds, ...look, champion })}\n`)
  since = computing()
}
const session = createTraining({
  ...options,
  goal,
  seed: createRNG(`deep-${seed}`).derive(goal).toSeed(),
  checkpoint: before.checkpoint,
  onGeneration,
})
const save = () => {
  const { checkpoint } = session
  const text = JSON.stringify({ seconds, checkpoint })
  writeFileSync(state, text)
  if ([100, 500, 1000, 2000].includes(checkpoint.generation))
    writeFileSync(
      new URL(`${name}-g${checkpoint.generation}.json`, folder),
      text
    )
}
const goOn = () =>
  until.endsWith('s')
    ? seconds < Number.parseFloat(until)
    : (session.checkpoint?.generation ?? 0) < Number(until)
while (goOn()) {
  await session.evolve({ generations: 50 })
  save()
}
const { generation, champion } = session.checkpoint
console.log(
  `${name}: generation ${generation}, ${seconds.toFixed(0)} s, ${champion.fitness.toFixed(0)} points`
)
