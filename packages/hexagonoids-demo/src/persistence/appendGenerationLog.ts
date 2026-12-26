import { appendFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

export interface GenerationLogEntry {
  generation: number
  method: AlgorithmName
  /** Points until the first crash. */
  bestFitness: number
  meanFitness: number
  seed: string
  elapsedMs: number
  timestamp: string
}

export const resolveGenerationsLogPath = (outputDir: string): string =>
  join(outputDir, 'generations-log.jsonl')

export async function appendGenerationLog(
  entry: GenerationLogEntry,
  outputDir: string
): Promise<void> {
  const logPath = resolveGenerationsLogPath(outputDir)
  await mkdir(dirname(logPath), { recursive: true })
  await appendFile(logPath, `${JSON.stringify(entry)}\n`, 'utf8')
}
