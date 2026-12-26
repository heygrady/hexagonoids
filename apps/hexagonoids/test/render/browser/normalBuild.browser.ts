import { readdirSync, readFileSync } from 'node:fs'

import { expect, it } from 'vite-plus/test'

// It needs no browser, but the finished build, which `yarn test:browser` has just made.
const dist = new URL('../../../dist/', import.meta.url)

/** The text of all files that the pages lead to. A replayed build can lie among the files of another one. */
function readSite(): Map<string, string> {
  const files = readdirSync(dist, { recursive: true, encoding: 'utf8' })
  const byName = new Map(files.map((file) => [file.split('/').at(-1), file]))
  const texts = new Map<string, string>()
  const follow = (file: string) => {
    if (texts.has(file)) return
    const text = readFileSync(new URL(file, dist), 'utf8')
    texts.set(file, text)
    for (const [name] of text.matchAll(/[\w.-]+\.(?:js|css)\b/g)) {
      const next = byName.get(name)
      if (next !== undefined) follow(next)
    }
  }
  for (const file of files) if (file.endsWith('.html')) follow(file)
  return texts
}

it('has nothing in it that records', () => {
  const site = readSite()
  const names = [...site.keys()].join(' ')
  // The files that would have it.
  expect(names).toContain('HexagonoidsCanvas')
  expect(names).toContain('population.worker')

  const traces =
    /hexagonoids\.(?:game|death|generation)|opentelemetry|startTelemetry|v1\/logs|BroadcastChannel|usedJSHeapSize/
  const found = [...site].flatMap(([file, text]) => {
    const [trace] = traces.exec(text) ?? []
    return trace === undefined ? [] : [`${trace} in ${file}`]
  })
  expect(found).toEqual([])
})
