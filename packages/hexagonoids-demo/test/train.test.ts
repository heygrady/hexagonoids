import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The built package, because its workers are built files.
import { loadGenome, runCli, train } from '@heygrady/hexagonoids-demo/node'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { discoverSourceGenomes } from '../src/features/scenarios/discovery.js'
import { parseScenarioArgs } from '../src/features/scenarios/options.js'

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
  iterations: 2,
  maxTicks: 60,
  curriculumEnabled: false,
  threadCount: 2,
} as const

describe('train', () => {
  it('trains in workers and saves what replay and the scenario builder read', async () => {
    const outputDir = join(directory, 'lab-1')
    const result = await train({ ...quick, outputDir })
    if (result.mode !== 'training') throw new Error('Expected a training')

    const { champion, executor } = loadGenome(result.bestFilePath)
    expect(champion).toEqual(result.best)
    expect(executor.forward(new Array(90).fill(0))).toHaveLength(4)
    expect(await runCli([result.bestFilePath, '--maxTicks', '60'])).toBe(0)

    const log = await readFile(result.generationsLogPath, 'utf8')
    const generations = log
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    expect(generations.map(({ generation }) => generation)).toEqual([1, 2])
    expect(generations[1].seeds).toEqual(['hexagonoids-phase03:g2:s0'])

    // A file of an earlier version is left out, and does not stop the rest.
    await writeFile(
      join(outputDir, 'best-Old.json'),
      '{"__kind":"SerializedOrganism","version":1,"genome":{}}'
    )
    const report = discoverSourceGenomes(
      parseScenarioArgs(['--lab-root', directory])
    )
    expect(
      report.sources.map(({ kind, generation, method }) => [
        kind,
        generation,
        method,
      ])
    ).toEqual([
      ['best-of-lab', champion.generation, 'neat'],
      ['hero-gen', 1, 'neat'],
      ['hero-gen', 2, 'neat'],
    ])
    expect(report.rejected).toHaveLength(1)
  })

  it('gives the same agent for the same seed, with any number of threads', async () => {
    const best = []
    for (const threadCount of [1, 3, 3]) {
      const outputDir = join(directory, String(best.length))
      const options = { ...quick, threadCount, maxTicks: 300, iterations: 3 }
      const result = await train({ ...options, outputDir, baseSeed: 'same' })
      if (result.mode !== 'training') throw new Error('Expected a training')
      best.push(result.best)
    }
    expect(best[1]).toEqual(best[0])
    expect(best[2]).toEqual(best[0])
  })
})
