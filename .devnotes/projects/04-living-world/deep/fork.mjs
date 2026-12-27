// node fork.mjs <run> <variant>
// Lets a population go on under other settings: writes a copy of its checkpoint as a run of the variant. `train.mjs` goes on
// from there. A checkpoint keeps the settings that it started with, so they are changed inside it, and its checksum is new.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

import { hashString } from '@neat-evolution/utils'

import { VARIANTS } from './variants.mjs'

/** The checkpoint with the settings of a variant. */
export const changed = (checkpoint, variant) => {
  const { config, population } = VARIANTS[variant].options
  const { champion, best } = checkpoint
  for (const { genome } of [champion, best])
    Object.assign(genome.config.neat, config?.neat)
  Object.assign(checkpoint.population.config.neat, config?.neat)
  Object.assign(checkpoint.population.populationOptions, population)
  return checkpoint
}

export const sealed = (checkpoint) => {
  const { algorithm, environment, seed, generation } = checkpoint
  const { champion, best, population, schedule } = checkpoint
  const checksum = hashString(
    JSON.stringify([
      [algorithm, environment, seed, generation],
      [champion, best, population, schedule],
    ])
  ).toString(36)
  return { ...checkpoint, checksum }
}

if (process.argv[1]?.endsWith('fork.mjs')) {
  const [, , run, variant] = process.argv
  const [, goal, seed] = run.split('-')
  const file = (name) => new URL(`../out/${name}.json`, import.meta.url)
  const target = file(`${variant}-${goal}-${seed}`)
  if (existsSync(target)) throw new Error(`${variant} has this run already`)
  const { seconds, checkpoint } = JSON.parse(readFileSync(file(run), 'utf8'))
  writeFileSync(
    target,
    JSON.stringify({
      seconds,
      checkpoint: sealed(changed(checkpoint, variant)),
    })
  )
  console.log(
    `${variant}-${goal}-${seed} goes on from generation ${checkpoint.generation}, ${seconds.toFixed(0)} s`
  )
}
