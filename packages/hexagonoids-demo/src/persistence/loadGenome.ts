import { readFileSync } from 'node:fs'

import { INPUT_COUNT, OUTPUT_COUNT } from '@heygrady/hexagonoids-environment'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import type { StaticExecutor } from '@neat-evolution/executor'
import { z } from 'zod'

/** A network that was trained on other inputs would fly blind. */
const io = z.object({
  inputs: z.literal(INPUT_COUNT),
  outputs: z.literal(OUTPUT_COUNT),
})

const championSchema = z.object({
  algorithm: z.string(),
  generation: z.number(),
  fitness: z.number(),
  genome: z.object({
    version: z.number(),
    config: z.unknown(),
    genomeOptions: z.looseObject({ initConfig: io.optional() }),
    initConfig: io,
    factoryOptions: z.unknown(),
  }),
})

/** Reads a saved champion as data. Throws when the file is not one. */
export function readChampion(pathname: string): Champion {
  let raw = ''
  try {
    raw = readFileSync(pathname, 'utf8')
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to read genome file "${pathname}": ${reason}`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to parse genome JSON at "${pathname}": ${reason}`)
  }

  const result = championSchema.safeParse(parsed)
  if (!result.success) {
    throw new Error(
      `"${pathname}" is not a genome that this version can read. Train a new one.`
    )
  }
  return result.data
}

/** A saved champion with its network, ready to play. */
export interface LoadedGenome {
  champion: Champion
  executor: StaticExecutor
}

/** Loads a champion, whichever method made it. */
export function loadGenome(pathname: string): LoadedGenome {
  const champion = readChampion(pathname)
  const algorithm = Object.values(algorithms).find(
    ({ id }) => id === champion.algorithm
  )
  if (algorithm == null) {
    throw new Error(`Unknown method "${champion.algorithm}" in "${pathname}"`)
  }
  return { champion, executor: championExecutor(algorithm, champion) }
}
