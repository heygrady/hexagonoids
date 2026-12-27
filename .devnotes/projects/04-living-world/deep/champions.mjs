// What `train.mjs` wrote about a run, the oldest first.
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { folderOf, VARIANTS } from './variants.mjs'

/** `at` is a generation, or a computing time such as 450s. Then these are the champions until then. */
export const championsUntil = (run, at) =>
  championsOf(run).filter(({ seconds, champion }) =>
    at.endsWith('s')
      ? seconds <= Number.parseFloat(at)
      : champion.generation <= Number(at)
  )

export const championsOf = (run) => {
  const file = new URL(`../out/${run}.jsonl`, import.meta.url)
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
}

/** Makes pilots of the champions of a run. They see what they saw when they learned, in whatever build the exam is. */
export const pilotsOf = async (run) => {
  const { build } = VARIANTS[run.split('-')[0]]
  const env = await import(
    `${folderOf(build)}/hexagonoids-environment/dist/esm/index.js`
  )
  return (champion) => {
    const executor = championExecutor(algorithms.NEAT, champion)
    return (game) => env.createNetworkPilot(executor, game)
  }
}

const valueOf = (value) => Object.values(value)[0]
/** The champions of a recording, with their goals. The recording is its `.jsonl` or `.jsonl.gz` file, with the champions next to it. */
export const recorded = (file) => {
  const bytes = readFileSync(file)
  const text = (file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString()
  const folder = file.slice(0, file.lastIndexOf('/') + 1)
  return text
    .trim()
    .split('\n')
    .flatMap((line) => JSON.parse(line).resourceLogs ?? [])
    .flatMap(({ scopeLogs }) => scopeLogs)
    .flatMap(({ logRecords }) => logRecords)
    .filter(({ eventName }) => eventName?.endsWith('.champion'))
    .map(({ attributes }) => {
      const { goal, attachment } = Object.fromEntries(
        attributes.map(({ key, value }) => [key, valueOf(value)])
      )
      const champion = JSON.parse(readFileSync(folder + attachment, 'utf8'))
      return { goal, champion }
    })
}
