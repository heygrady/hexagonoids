import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { SearchArtifactBundle, SearchArtifactPlan } from './contracts.js'

const PACKAGE_ROOT = fileURLToPath(new URL('../../..', import.meta.url))

export function createSearchExperimentId(name?: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  if (name != null && name.length > 0) {
    return `${name}-${timestamp}`
  }
  return timestamp
}

export function createSearchArtifactPlan(
  experimentId: string,
  rootDir = resolve(PACKAGE_ROOT, '.artifacts', 'search')
): SearchArtifactPlan {
  return {
    rootDir: join(rootDir, experimentId),
    files: {
      config: 'config.json',
      results: 'results.json',
      summary: 'summary.txt',
    },
  }
}

export async function writeSearchArtifacts<TConfig, TResult>(options: {
  plan: SearchArtifactPlan
  bundle: SearchArtifactBundle<TConfig, TResult>
}): Promise<{
  experimentDir: string
  configPath: string
  resultsPath: string
  summaryPath: string
}> {
  const experimentDir = options.plan.rootDir
  await mkdir(experimentDir, { recursive: true })

  const configPath = join(experimentDir, options.plan.files.config)
  await writeFile(
    configPath,
    `${JSON.stringify(options.bundle.config, null, 2)}\n`,
    'utf8'
  )

  const resultsPath = join(experimentDir, options.plan.files.results)
  await writeFile(
    resultsPath,
    `${JSON.stringify(options.bundle.results, null, 2)}\n`,
    'utf8'
  )

  const summaryPath = join(experimentDir, options.plan.files.summary)
  await writeFile(summaryPath, options.bundle.summary, 'utf8')

  return {
    experimentDir,
    configPath,
    resultsPath,
    summaryPath,
  }
}
