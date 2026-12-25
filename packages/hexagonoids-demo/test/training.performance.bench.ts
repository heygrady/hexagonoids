import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The built package, because its workers are built files.
import { train } from '@heygrady/hexagonoids-demo/node'
import { describe, test } from 'vite-plus/test'

async function withTempOutputDir<T>(
  prefix: string,
  run: (outputDir: string) => Promise<T>
): Promise<T> {
  const outputDir = await mkdtemp(join(tmpdir(), `${prefix}-`))
  try {
    return await run(outputDir)
  } finally {
    await rm(outputDir, { recursive: true, force: true })
  }
}

describe('training performance', () => {
  test('NEAT short run (64 genomes, 3000 ticks, 3 generations)', async ({
    bench,
  }) => {
    await bench('NEAT short run (64 genomes, 3000 ticks, 3 generations)', async () => {
      await withTempOutputDir('hex-short-train', async (outputDir) => {
        await train({
          method: 'NEAT',
          populationSize: 64,
          generations: 3,
          games: 4,
          seed: 'perf-short-v1',
          maxTicks: 3000,
          outputDir,
        })
      })
    }).run({
      iterations: 1,
      warmupIterations: 0,
      time: 0,
      warmupTime: 0,
    })
  })

  test('NEAT baseline (100 genomes, 1000 ticks, 10 generations)', async ({
    bench,
  }) => {
    await bench('NEAT baseline (100 genomes, 1000 ticks, 10 generations)', async () => {
      await withTempOutputDir('hex-baseline-train', async (outputDir) => {
        await train({
          method: 'NEAT',
          populationSize: 100,
          generations: 10,
          games: 1,
          seed: 'perf-baseline-v1',
          maxTicks: 1000,
          outputDir,
        })
      })
    }).run({
      iterations: 1,
      warmupIterations: 0,
      time: 0,
      warmupTime: 0,
    })
  })
})
