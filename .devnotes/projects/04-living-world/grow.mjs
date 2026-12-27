// node grow.mjs <goal> <seed> <generations>
// Trains one population of the arena with three workers, and keeps in out/grow/ for each generation: its champion, how
// many steps each network flew, and how much processor time that took. The other scripts here read it. Processor time
// says how long a generation takes on a computer that does nothing else, also when this one is busy.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'

import { SharedWorkers } from '@neat-evolution/evolution-session'

const [, , goal, seed, generations] = process.argv
const { createTraining } = await import(
  new URL(
    '../../../packages/hexagonoids-demo/dist/esm/index.js',
    import.meta.url
  ).href
)
const folder = new URL('out/grow/', import.meta.url)
mkdirSync(folder, { recursive: true })
const file = new URL(`${goal}-${seed}.jsonl`, folder)
writeFileSync(file, '')

const shared = {
  next: new SharedArrayBuffer(4),
  rows: new SharedArrayBuffer(16 * 1000),
}
const next = new Int32Array(shared.next)
const rows = new Float64Array(shared.rows)
const workers = new SharedWorkers({
  threads: 3,
  createWorker: () =>
    new Worker(new URL('./grow.worker.mjs', import.meta.url), {
      workerData: shared,
    }),
})
await workers.pool.ready()
let main = process.threadCpuUsage()
const session = createTraining({
  goal,
  seed: `grow-${seed}-${goal}`,
  workers,
  onGeneration: ({ champion }) => {
    const count = Atomics.exchange(next, 0, 0)
    const networks = Array.from({ length: count }, (_, i) => ({
      ticks: rows[2 * i],
      cpu: Number(rows[2 * i + 1].toFixed(2)),
    }))
    const { user, system } = process.threadCpuUsage(main)
    main = process.threadCpuUsage()
    const breeding = (user + system) / 1000
    appendFileSync(
      file,
      `${JSON.stringify({ champion, networks, breeding })}\n`
    )
  },
})
await session.evolve({ generations: Number(generations) })
await workers.close()
