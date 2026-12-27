import { worldOf } from '@heygrady/hexagonoids-engine'
import { getNumCells, getResolution } from 'h3-js'
import { expect, it } from 'vite-plus/test'

import { resolutionOf } from '../../src/components/hexagonoids/frame/cells'
import { WORLD_ORDER } from '../../src/components/hexagonoids/worlds/solarSystem'
import { trailsOf } from '../../src/components/hexagonoids/worlds/trails'

it.each(WORLD_ORDER)('lights a few cells of %s, always the same ones', (id) => {
  const cells = trailsOf(id)
  const resolution = resolutionOf(worldOf(id))
  for (const cell of cells) expect(getResolution(cell)).toBe(resolution)
  const share = cells.size / getNumCells(resolution)
  expect(share).toBeGreaterThan(0.01)
  expect(share).toBeLessThan(0.2)
  expect(trailsOf(id)).toEqual(cells)
})
