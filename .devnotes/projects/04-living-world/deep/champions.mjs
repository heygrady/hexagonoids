// What `train.mjs` wrote about a run, the oldest first.
import { existsSync, readFileSync } from 'node:fs'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { folderOf, VARIANTS } from './variants.mjs'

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
