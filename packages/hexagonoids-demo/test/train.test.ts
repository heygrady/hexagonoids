import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The built package, because its workers are built files.
import { loadGenome, runCli, train } from '@heygrady/hexagonoids-demo/node'
import { INPUT_COUNT } from '@heygrady/hexagonoids-environment'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

let directory = ''
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'hexagonoids-train-'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(async () => {
  vi.restoreAllMocks()
  await rm(directory, { recursive: true, force: true })
})

const quick = {
  method: 'NEAT',
  populationSize: 8,
  generations: 2,
  games: 2,
  maxTicks: 60,
  threads: 2,
} as const

describe('train', () => {
  it('trains in workers and saves what replay reads', async () => {
    const result = await train({ ...quick, outputDir: directory })

    const { champion, executor } = loadGenome(result.bestFilePath)
    expect(champion).toEqual(result.best)
    expect(champion.generation).toBe(2)
    expect(executor.forward(new Array(INPUT_COUNT).fill(0))).toHaveLength(4)
    expect(await runCli([result.bestFilePath, '--maxTicks', '60'])).toBe(0)

    const log = await readFile(result.generationsLogPath, 'utf8')
    const generations = log
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    expect(generations.map(({ generation }) => generation)).toEqual([1, 2])
  })

  it.each([false, true])(
    'gives the same agent for the same seed, with any number of threads (alone: %s)',
    async (alone) => {
      const best = []
      for (const threads of [1, 3, 3]) {
        const outputDir = join(directory, String(best.length))
        const options = {
          ...quick,
          alone,
          threads,
          maxTicks: 300,
          generations: 3,
        }
        best.push((await train({ ...options, outputDir, seed: 'same' })).best)
      }
      expect(best[1]).toEqual(best[0])
      expect(best[2]).toEqual(best[0])
    },
    30_000
  )
})
