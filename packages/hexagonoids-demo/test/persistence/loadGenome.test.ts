import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vite-plus/test'

import { loadGenome, readChampion } from '../../src/persistence/loadGenome.js'

describe('loadGenome', () => {
  it('throws an explicit parse error for invalid JSON', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'hexagonoids-load-genome-'))
    const pathname = join(directory, 'broken.json')
    await writeFile(pathname, '{not-valid-json', 'utf8')

    expect(() => loadGenome(pathname)).toThrowError(
      `Failed to parse genome JSON at "${pathname}"`
    )
  })

  it('refuses a genome of an earlier version', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'hexagonoids-load-genome-'))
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

  it('refuses a network that was trained before inputs were read as they are', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'hexagonoids-load-genome-'))
    const pathname = join(directory, 'bent-inputs.json')
    const load = async (neat: object) => {
      const genome = {
        config: { neat },
        genomeOptions: {},
        initConfig: { inputs: 90, outputs: 4 },
        factoryOptions: { hiddenNodes: [], links: [] },
      }
      const champion = { algorithm: 'neat', generation: 1, fitness: 0, genome }
      await writeFile(pathname, JSON.stringify(champion), 'utf8')
      return readChampion(pathname)
    }

    await expect(load({ mutateOnlyOneLink: true })).rejects.toThrowError(
      'is not a genome that this version can read'
    )
    expect(await load({ mutateLinkWeightShare: 0.1 })).toHaveProperty('genome')
  })
})
