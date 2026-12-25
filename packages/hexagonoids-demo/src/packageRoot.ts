import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function findPackageRoot() {
  let dir = dirname(fileURLToPath(import.meta.url))
  while (dir !== dirname(dir)) {
    // Not `package.json`, because `dist/cjs` has one too.
    if (existsSync(resolve(dir, 'README.md'))) return dir
    dir = dirname(dir)
  }
  throw new Error('Could not find package root')
}

/** The folder of this package. It is the same for the source files and for the built ones. */
export const packageRoot = findPackageRoot()
