import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import type { Champion } from '@neat-evolution/evolution-session'

/** Saves a champion as JSON. `loadGenome` reads it. */
export async function saveGenome(
  pathname: string,
  champion: Champion
): Promise<void> {
  await mkdir(dirname(pathname), { recursive: true })
  await writeFile(pathname, `${JSON.stringify(champion, null, 2)}\n`, 'utf8')
}

/** Where the best network of a generation is saved. */
export const generationGenomePath = (
  outputDir: string,
  generation: number
): string =>
  join(outputDir, 'genomes', `gen-${String(generation).padStart(3, '0')}.json`)
