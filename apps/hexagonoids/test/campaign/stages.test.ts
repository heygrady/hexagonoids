import { worldOf } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  pilotsByPlace,
  pilotsBySize,
  STAGE_ROCKS,
  stageOf,
} from '../../src/components/hexagonoids/campaign/stages'
import { COLONY_IDS } from '../../src/components/hexagonoids/worlds/colonies'

const WORLDS = COLONY_IDS.map(worldOf)
const PLACES = STAGE_ROCKS.map((_, place) => place)

describe.each([
  ['by the size of the world', pilotsBySize],
  ['by the place alone', pilotsByPlace],
])('the pilots %s', (_name, pilotsOn) => {
  it('are never fewer on the same world in a later place, and fit on the board', () => {
    for (const world of WORLDS) {
      const counts = PLACES.map((place) => pilotsOn(world, place))
      expect(counts).toEqual(counts.toSorted((a, b) => a - b))
      expect(Math.min(...counts)).toBeGreaterThan(0)
      expect(Math.max(...counts)).toBeLessThanOrEqual(10)
    }
  })
})

it('has as many pilots at a place on every world, in the table by place', () => {
  for (const place of PLACES) {
    const counts = WORLDS.map((world) => pilotsByPlace(world, place))
    expect(new Set(counts).size).toBe(1)
  }
})

it('has more rocks on each world, and stays at the last place after all of them', () => {
  expect(STAGE_ROCKS).toHaveLength(COLONY_IDS.length)
  expect(new Set(STAGE_ROCKS).size).toBe(STAGE_ROCKS.length)
  expect(STAGE_ROCKS).toEqual(STAGE_ROCKS.toSorted((a, b) => a - b))
  const world = worldOf('ultima')
  expect(stageOf(world, 10)).toEqual(stageOf(world, 9))
})
