import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'

/**
 * Where the sessions are kept: `.local/telemetry` in the main checkout of the repository around `from`, so that all of its
 * worktrees share one folder. `LOCAL_TELEMETRY_DIR` names another one.
 */
export function telemetryFolder(from: string = process.cwd()): string {
  const { LOCAL_TELEMETRY_DIR: chosen } = process.env
  if (chosen) return resolve(chosen)
  let root = from
  try {
    const args = ['rev-parse', '--path-format=absolute', '--git-common-dir']
    root = dirname(
      execFileSync('git', args, {
        cwd: from,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim()
    )
  } catch {
    // Not in a repository.
  }
  return resolve(root, '.local/telemetry')
}
