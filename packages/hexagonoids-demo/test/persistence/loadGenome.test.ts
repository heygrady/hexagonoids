import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vite-plus/test'

import { loadGenome } from '../../src/persistence/loadGenome.js'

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
})
