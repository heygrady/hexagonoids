import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { createReceiver } from '@heygrady/telemetry/node'
import type { AstroIntegration } from 'astro'

/** The commit of the site, with a `+` if something is not committed. */
function commitOf(root: URL): string {
  const git = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: fileURLToPath(root),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  try {
    const changes = git('status', '--porcelain', '--untracked-files=no')
    return git('rev-parse', '--short', 'HEAD') + (changes === '' ? '' : '+')
  } catch {
    return 'unknown'
  }
}

function nameOf(root: URL): string {
  const text = readFileSync(new URL('package.json', root), 'utf8')
  return (JSON.parse(text) as { name?: string }).name ?? 'unknown'
}

/**
 * Whether the pages record. In `astro dev` they do, unless `LOCAL_TELEMETRY` is 0. In a build they do not, unless it is 1:
 * that is a build for a play test on this computer. With `all`, both also record the browsers of tests.
 */
function isRecorded(command: string, setting: string | undefined): boolean {
  if (command === 'dev') return setting !== '0'
  return command === 'build' && (setting === '1' || setting === 'all')
}

/**
 * Records what happens on the pages of a site, on this computer only:
 *
 * - sets `import.meta.env.TELEMETRY`. Put what only records behind an `if` on it, and a normal build has none of it.
 * - starts to send on each page, before anything on it runs.
 * - in `astro dev`, keeps what the pages send. A finished build needs a server that does the same, see `serveSite` in
 *   `@heygrady/telemetry/node`.
 */
export default function telemetry(): AstroIntegration {
  let isOn = false
  return {
    name: '@heygrady/astro-telemetry',
    hooks: {
      'astro:config:setup': ({
        command,
        config: { root },
        updateConfig,
        injectScript,
      }) => {
        const { LOCAL_TELEMETRY: setting } = process.env
        isOn = isRecorded(command, setting)
        const define = { 'import.meta.env.TELEMETRY': JSON.stringify(isOn) }
        updateConfig({ vite: { define } })
        if (!isOn) return

        const facts = {
          'service.name': nameOf(root),
          'vcs.ref.head.revision': commitOf(root),
          'deployment.environment.name': command,
        }
        const recordsAutomation = setting === 'all'
        injectScript(
          'before-hydration',
          `import { startTelemetry } from '@heygrady/telemetry/browser'
startTelemetry(${JSON.stringify({ endpoint: '', facts, recordsAutomation })})`
        )
      },
      'astro:server:setup': ({ server }) => {
        if (!isOn) return
        const receive = createReceiver()
        server.middlewares.use((request, response, next) => {
          receive(request, response).then((isDone) => {
            if (!isDone) next()
          }, next)
        })
      },
    },
  }
}
