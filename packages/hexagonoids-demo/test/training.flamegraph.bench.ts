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

describe('training flamegraph target', () => {
  test('NEAT flamegraph run (32 genomes, 400 ticks, 1 generation)', async ({
    bench,
  }) => {
    await bench('NEAT flamegraph run (32 genomes, 400 ticks, 1 generation)', async () => {
      await withTempOutputDir('hex-flame-train', async (outputDir) => {
        await train({
          method: 'NEAT',
          populationSize: 32,
          generations: 1,
          games: 1,
          seed: 'perf-flame-v1',
          maxTicks: 400,
          threads: 1,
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
