import { mkdirSync, writeFileSync } from 'node:fs'
import inspector from 'node:inspector/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const option = (value) => ({ type: 'string', default: value })

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    method: option('NEAT'),
    populationSize: option('32'),
    generations: option('1'),
    games: option('8'),
    maxTicks: option('400'),
    threads: option('1'),
    seed: option('perf-profile-v1'),
    outputDir: option('.artifacts/profile-output'),
    profileOutput: option('.artifacts/cpuprofiles/latest.cpuprofile'),
    cpuProfileDir: option('.artifacts/cpuprofiles/latest.workers'),
  },
})
const profileOutput = resolve(packageRoot, values.profileOutput)
mkdirSync(dirname(profileOutput), { recursive: true })

const { train } = await import('../dist/esm/train.js')
const session = new inspector.Session()
session.connect()
await session.post('Profiler.enable')
await session.post('Profiler.start')
const { best } = await train({
  method: values.method,
  populationSize: Number(values.populationSize),
  generations: Number(values.generations),
  games: Number(values.games),
  maxTicks: Number(values.maxTicks),
  threads: Number(values.threads),
  seed: values.seed,
  outputDir: resolve(packageRoot, values.outputDir),
  cpuProfileDir: resolve(packageRoot, values.cpuProfileDir),
})
const { profile } = await session.post('Profiler.stop')
session.disconnect()

writeFileSync(profileOutput, JSON.stringify(profile))
console.log(`Profile written: ${profileOutput}`)
console.log(`Best score: ${best.fitness}`)
