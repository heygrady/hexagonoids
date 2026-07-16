import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import {
  createSearchArtifactPlan,
  writeSearchArtifacts,
} from '../src/features/search/nodeArtifacts.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true }))
  )
})

describe('search artifacts', () => {
  it('places the default artifact directory under the demo package', () => {
    const packageRoot = fileURLToPath(new URL('..', import.meta.url))

    expect(createSearchArtifactPlan('experiment').rootDir).toBe(
      resolve(packageRoot, '.artifacts', 'search', 'experiment')
    )
  })

  it('writes config, results, and summary artifacts', async () => {
    const rootDir = await mkdtemp(join(tmpdir(), 'hexagonoids-search-'))
    temporaryDirectories.push(rootDir)
    const plan = createSearchArtifactPlan('experiment', rootDir)

    const paths = await writeSearchArtifacts({
      plan,
      bundle: {
        config: { populationSize: 10 },
        results: [{ label: 'candidate-a', score: 42 }],
        summary: 'candidate-a: 42\n',
      },
    })

    expect(paths.experimentDir).toBe(join(rootDir, 'experiment'))
    await expect(readFile(paths.configPath, 'utf8')).resolves.toBe(
      '{\n  "populationSize": 10\n}\n'
    )
    await expect(readFile(paths.resultsPath, 'utf8')).resolves.toBe(
      '[\n  {\n    "label": "candidate-a",\n    "score": 42\n  }\n]\n'
    )
    await expect(readFile(paths.summaryPath, 'utf8')).resolves.toBe(
      'candidate-a: 42\n'
    )
  })
})
