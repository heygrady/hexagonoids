import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { INPUT_COUNT } from '@heygrady/hexagonoids-environment'
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test'

import { loadGenome, readChampion } from '../../src/persistence/loadGenome.js'

describe('loadGenome', () => {
  let directory = ''
  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'hexagonoids-load-genome-'))
  })
  afterAll(() => rm(directory, { recursive: true }))

  it('throws an explicit parse error for invalid JSON', async () => {
    const pathname = join(directory, 'broken.json')
    await writeFile(pathname, '{not-valid-json', 'utf8')

    expect(() => loadGenome(pathname)).toThrowError(
      `Failed to parse genome JSON at "${pathname}"`
    )
  })

  it('refuses a genome of an earlier version', async () => {
    const pathname = join(directory, 'old.json')
    await writeFile(
      pathname,
      JSON.stringify({
        __kind: 'SerializedOrganism',
        version: 1,
        genome: { config: {}, state: {}, factoryOptions: {} },
        organismState: { generation: 3, fitness: 10.25 },
      }),
      'utf8'
    )

    expect(() => loadGenome(pathname)).toThrowError(
      `"${pathname}" is not a genome that this version can read. Train a new one.`
    )
  })

  it('refuses a network that was trained on other inputs', async () => {
    const pathname = join(directory, 'inputs.json')
    const load = async (inputs: number) => {
      const genome = {
        version: 1,
        config: {},
        genomeOptions: {},
        initConfig: { inputs, outputs: 4 },
        factoryOptions: { hiddenNodes: [], links: [] },
      }
      const champion = { algorithm: 'neat', generation: 1, fitness: 0, genome }
      await writeFile(pathname, JSON.stringify(champion), 'utf8')
      return readChampion(pathname)
    }

    await expect(load(90)).rejects.toThrowError(
      'is not a genome that this version can read'
    )
    // Without the version, the game would refuse every network.
    expect(await load(INPUT_COUNT)).toHaveProperty('genome.version', 1)
  })
})
