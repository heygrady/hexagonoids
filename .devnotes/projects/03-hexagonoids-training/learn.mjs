// node learn.mjs <seed> [seconds | g<generation>] [goals] [change]
// Trains the populations of the arena with three shared workers, and goes on from where the last call for this seed
// stopped. It keeps the champion of every generation in out/learn/, with the seconds of training until then. More
// workers make the same champions, only sooner: see `heroes.mjs`. `change` tries other numbers for the goals of the call: '{"second":30}'.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { Worker } from 'node:worker_threads'

import { SharedWorkers } from '@neat-evolution/evolution-session'

const [, , seed, seconds = '60', goals = 'miner,hunter,generalist', change] =
  process.argv
/** Part of the file names: '-second30'. */
const label = change ? `-${change.replaceAll(/[^a-z0-9]/gi, '')}` : ''
const W = new URL('../../../packages', import.meta.url).href
const { createTraining } = await import(
  `${W}/hexagonoids-demo/dist/esm/index.js`
)
const folder = new URL('out/learn/', import.meta.url)
mkdirSync(folder, { recursive: true })

const workers = new SharedWorkers({
  threads: 3,
  createWorker: () =>
    new Worker(new URL('./learn.worker.mjs', import.meta.url), {
      workerData: { change: change && JSON.parse(change) },
    }),
})
await Promise.all(
  goals.split(',').map(async (goal) => {
    const name = `${goal}${label}-${seed}`
    const state = new URL(`${name}.json`, folder)
    const before = existsSync(state)
      ? JSON.parse(readFileSync(state, 'utf8'))
      : { trained: 0 }
    let { trained } = before
    const session = createTraining({
      goal,
      seed: `learn-${seed}-${goal}`,
      workers,
      checkpoint: before.checkpoint,
      onGeneration: ({ champion, elapsedMs }) => {
        trained = before.trained + elapsedMs / 1000
        appendFileSync(
          new URL(`${name}.jsonl`, folder),
          `${JSON.stringify({ trained, champion })}\n`
        )
      },
    })
    const left = Number(seconds.slice(1)) - (before.checkpoint?.generation ?? 0)
    await session.evolve(
      seconds.startsWith('g')
        ? { generations: Math.max(0, left) }
        : { secondsLimit: Number(seconds) }
    )
    const { checkpoint } = session
    writeFileSync(state, JSON.stringify({ trained, checkpoint }))
    console.log(
      `${name}: generation ${checkpoint.generation} after ${trained.toFixed(0)} s, ${checkpoint.champion.fitness.toFixed(0)} points`
    )
  })
)
await workers.close()
