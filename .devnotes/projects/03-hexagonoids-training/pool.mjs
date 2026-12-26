// node pool.mjs <workers> <seconds>
// Trains the three populations with one shared pool, as the arena will, and says how fast it goes, what the workers do
// and how much memory they hold. The seeds are always the same, so more generations are the same ones and then more.
import { performance, PerformanceObserver } from 'node:perf_hooks'
import { isMainThread, Worker, workerData } from 'node:worker_threads'

const W = new URL('../../../packages', import.meta.url).href
const demo = `${W}/hexagonoids-demo/dist/esm`
const mb = (bytes) => Math.round(bytes / 2 ** 20)
const sum = (list) => list.reduce((a, b) => a + b, 0)
const percent = (share) => `${(100 * share).toFixed(0)}%`

async function measure(threads, seconds) {
  const { createTraining } = await import(`${demo}/index.js`)
  const { SharedWorkers } = await import('@neat-evolution/evolution-session')
  const list = []
  const collecting = []
  const workers = new SharedWorkers({
    threads,
    createWorker: () => {
      const gc = new SharedArrayBuffer(8)
      const worker = new Worker(new URL(import.meta.url), {
        workerData: { gc },
      })
      list.push(worker)
      collecting.push(new Float64Array(gc))
      return worker
    },
  })
  await workers.pool.ready()
  const done = {}
  const sessions = ['miner', 'hunter', 'generalist'].map((goal) =>
    createTraining({
      goal,
      seed: `pool-${goal}`,
      workers,
      onGeneration: ({ number }) => {
        done[goal] = number
      },
    })
  )

  const cpuBefore = await Promise.all(list.map((w) => w.cpuUsage()))
  const allBefore = process.cpuUsage()
  const mainBefore = process.threadCpuUsage()
  const idleBefore = list.map((w) => w.performance.eventLoopUtilization())
  const startedAt = performance.now()
  const runs = sessions.map((session) => session.evolve())
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
  const ms = performance.now() - startedAt
  const inMs = ({ user, system }) => (user + system) / 1000
  const used = sum(
    (await Promise.all(list.map((w, i) => w.cpuUsage(cpuBefore[i])))).map(inMs)
  )
  const helpers =
    inMs(process.cpuUsage(allBefore)) -
    inMs(process.threadCpuUsage(mainBefore)) -
    used
  const busy = list.map(
    (w, i) => w.performance.eventLoopUtilization(idleBefore[i]).utilization
  )
  const heaps = await Promise.all(list.map((w) => w.getHeapStatistics()))
  const generations = sum(Object.values(done))

  console.log(`${threads} workers, ${seconds} seconds:`, done)
  console.log(
    `${((generations / ms) * 60_000).toFixed(0)} generations a minute, ${(used / generations).toFixed(0)} ms of worker time for each`
  )
  console.log(
    `workers: have work ${percent(sum(busy) / threads)} of the time, get a core ${percent(used / ms / threads)}, collect garbage ${percent(sum(collecting.map(([x]) => x)) / ms / threads)}`
  )
  console.log(`helpers of V8: ${(helpers / ms).toFixed(1)} cores`)
  console.log(
    `heap of a worker: ${mb(sum(heaps.map((h) => h.total_physical_size)) / threads)} MB, of which data ${mb(sum(heaps.map((h) => h.used_heap_size)) / threads)} MB`
  )
  await Promise.all(sessions.map((session) => session.stop()))
  await Promise.all(runs)
  await workers.close()
}

if (isMainThread) {
  const [, , threads = '4', seconds = '20'] = process.argv
  await measure(Number(threads), Number(seconds))
} else {
  const gc = new Float64Array(workerData.gc)
  new PerformanceObserver((list) => {
    for (const { duration } of list.getEntries()) gc[0] += duration
  }).observe({ entryTypes: ['gc'] })
  await import(`${demo}/train.worker.js`)
}
