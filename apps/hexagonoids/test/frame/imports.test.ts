import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, it } from 'vite-plus/test'

const folder = join(
  import.meta.dirname,
  '../../src/components/hexagonoids/frame'
)

it('works without Solid and without a renderer', () => {
  const files = readdirSync(folder)
  expect(files.length).toBeGreaterThan(5)
  const found = files.flatMap((file) => {
    const text = readFileSync(join(folder, file), 'utf8')
    return [
      ...text.matchAll(/from '(solid-js|@solidjs|@babylonjs)[^']*'/g),
    ].map(([line]) => `${file}: ${line}`)
  })
  expect(found).toEqual([])
})
