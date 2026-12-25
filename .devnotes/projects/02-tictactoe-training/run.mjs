import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
// node run.mjs <experiment> [threads=4]: runs every condition of an experiment in experiments.json
// with every seed, at most `threads` at a time, and adds each result to out/<experiment>.jsonl.
// Finished runs are skipped.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
if (isMainThread) {
  const experiment = process.argv[2]
  const spec = JSON.parse(
    readFileSync(new URL('./experiments.json', import.meta.url), 'utf8')
  )[experiment]
  mkdirSync(new URL('./out/', import.meta.url), { recursive: true })
  const out = new URL(`./out/${experiment}.jsonl`, import.meta.url).pathname
  const done = new Set(
    existsSync(out)
      ? readFileSync(out, 'utf8')
          .trim()
          .split('\n')
          .filter(Boolean)
          .map((l) => {
            const r = JSON.parse(l)
            return `${r.name}/${r.seed}`
          })
      : []
  )
  const jobs = []
  for (let s = spec.from ?? 1; s < (spec.from ?? 1) + spec.runs; s++)
    for (const [name, options] of Object.entries(spec.conditions))
      if (!done.has(`${name}/${s}`))
        jobs.push({ name, seed: s, options: { ...spec.common, ...options } })
  const threads = Math.min(4, Number(process.argv[3] ?? 4), jobs.length)
  const start = Date.now()
  let failed = 0
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise((resolve) => {
          const w = new Worker(new URL(import.meta.url))
          const next = () => {
            const j = jobs.shift()
            if (j) w.postMessage(j)
            else void w.terminate().then(resolve)
          }
          w.on('message', (r) => {
            if (r.error) {
              failed++
              console.log(r.name, r.seed, r.error)
            } else appendFileSync(out, JSON.stringify(r) + '\n')
            next()
          })
          w.on('error', (e) => {
            failed++
            console.log('worker failed', e)
            resolve()
          })
          next()
        })
    )
  )
  console.log(
    `finished in ${((Date.now() - start) / 1000).toFixed(0)} s, ${failed} failed`
  )
} else {
  const { train } = await import('./train.mjs')
  parentPort.on('message', async ({ name, seed, options }) => {
    try {
      // The seed alone starts the run, so conditions with the same start share it.
      parentPort.postMessage({
        name,
        seed,
        ...(await train(options, `run ${seed}`)),
      })
    } catch (e) {
      parentPort.postMessage({ name, seed, error: String(e?.stack ?? e) })
    }
  })
}
