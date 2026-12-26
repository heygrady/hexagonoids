import {
  createGame,
  ROCK_LARGE_SIZE,
  spawnRock,
  startPlayer,
} from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import { spawnMarkers } from '../../src/components/hexagonoids/frame/spawnMarkers'

it('marks the ship, each rock, and the circle where rocks come in', () => {
  const { state, rng } = createGame({ seed: 'markers' })
  expect(spawnMarkers(state)).toEqual([])

  startPlayer(state, DEFAULT_PLAYER_ID, rng)
  const [ship] = state.ships.values()
  if (ship === undefined) throw new Error('No ship')
  const withoutRocks = spawnMarkers(state).length
  // Two places on the circle can share a cell.
  expect(withoutRocks).toBeGreaterThan(1 + 32)
  expect(withoutRocks).toBeLessThanOrEqual(1 + 64)

  spawnRock(state, { x: -ship.x, y: -ship.y, z: -ship.z }, ROCK_LARGE_SIZE, rng)
  const cells = spawnMarkers(state)
  expect(cells).toHaveLength(withoutRocks + 1)
  for (const triangles of cells) {
    expect([5 * 16, 6 * 16]).toContain(triangles.length)
  }
})
