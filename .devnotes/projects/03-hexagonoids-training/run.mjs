// node run.mjs <experiment> [threads=4]: every condition of experiments.json with every seed. Finished runs are skipped. Results in out/<experiment>.jsonl
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
const at = (p) => new URL(p, import.meta.url).pathname
if (isMainThread) {
  const [name, threads = 4, only] = process.argv.slice(2),
    spec = JSON.parse(readFileSync(at('experiments.json'), 'utf8'))[name],
    out = at(`out/${name}.jsonl`)
  mkdirSync(at(`out/${name}`), { recursive: true })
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
  for (let s = spec.from; s < spec.from + spec.runs; s++)
    for (const [c, o] of Object.entries(spec.conditions))
      if (!done.has(`${c}/${s}`) && (!only || c === only))
        jobs.push({
          name: c,
          seed: s,
          experiment: name,
          options: { ...spec.common, ...o },
        })
  const all = jobs.length,
    t0 = Date.now()
  let n = 0,
    failed = 0
  console.log(`${all} runs`)
  await Promise.all(
    Array.from(
      { length: Math.min(4, +threads, all) },
      () =>
        new Promise((end) => {
          const w = new Worker(new URL(import.meta.url)),
            next = () => {
              const j = jobs.shift()
              if (j) w.postMessage(j)
              else void w.terminate().then(end)
            }
          w.on('message', (r) => {
            n++
            if (r.error) {
              failed++
              console.log(r.name, r.seed, r.error)
            } else {
              appendFileSync(out, JSON.stringify(r) + '\n')
              console.log(
                `${n}/${all} ${((Date.now() - t0) / 1000).toFixed(0)} s  ${r.name} #${r.seed}: ${r.points.toFixed(0)} points, ${r.seconds.toFixed(0)} s, ${r.generations} generations, ${r.wall.toFixed(0)} s`
              )
            }
            next()
          })
          w.on('error', (e) => {
            failed++
            console.log('worker failed', e)
            end()
          })
          next()
        })
    )
  )
  console.log(
    `finished in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${failed} failed`
  )
} else {
  console.debug = () => {}
  const log = console.log
  console.log = (...a) => {
    if (!String(a[0]).startsWith('BJS')) log(...a)
  }
  const { train } = await import('./train.mjs')
  await import('./scores.mjs').catch((e) => {
    if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e
  })
  const { trainES } = await import('./es.mjs')
  parentPort.on('message', async ({ name, seed, experiment, options }) => {
    try {
      let genome
      const r =
        options.algorithm === 'CMA-ES'
          ? await trainES(options, `run ${seed}`)
          : await train(options, `run ${seed}`, (k) => {
              genome = k.genome
            })
      if (genome)
        writeFileSync(
          at(
            `out/${experiment}/${name.replace(/[^a-z0-9]+/gi, '-')}-${seed}.json`
          ),
          JSON.stringify(genome.toFactoryOptions())
        )
      parentPort.postMessage({ name, seed, ...r })
    } catch (e) {
      parentPort.postMessage({ name, seed, error: String(e?.stack ?? e) })
    }
  })
}
