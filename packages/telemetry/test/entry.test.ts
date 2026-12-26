import { readFileSync } from 'node:fs'

import { expect, it } from 'vite-plus/test'

const src = new URL('../src/', import.meta.url)

/** All files that a file reaches, and all packages. */
function reach(file: URL, found = new Set<string>()): Set<string> {
  const name = file.pathname.replace(src.pathname, '')
  if (found.has(name)) return found
  found.add(name)
  const text = readFileSync(file, 'utf8')
  for (const [, from = ''] of text.matchAll(/(?:from|import) '([^']+)'/g)) {
    if (from.startsWith('.')) {
      reach(new URL(from.replace(/\.js$/, '.ts'), file), found)
    } else found.add(from)
  }
  return found
}
const reached = (file: string) => [...reach(new URL(file, src))].toSorted()

it('gives an app nothing but the contract', () => {
  expect(reached('index.ts')).toEqual(['index.ts'])
})

it('keeps Node out of the browser, and OpenTelemetry out of Node', () => {
  const browser = reached('browser.ts')
  expect(browser).toContain('@opentelemetry/sdk-logs')
  expect(browser.filter((name) => /^node[:/]/.test(name))).toEqual([])
  const node = reached('node/index.ts')
  expect(node).toContain('node:fs')
  expect(node.filter((name) => /opentelemetry|browser/.test(name))).toEqual([])
})
