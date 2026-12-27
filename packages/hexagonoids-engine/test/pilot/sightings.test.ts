import { expect, it } from 'vite-plus/test'
import { lookAround } from '../../src/features/pilot/sightings.js'
import {
  createGame,
  pointAround,
  ROCK_LARGE_SIZE,
  ROCK_RANGE,
  spawnRock,
  startPlayer,
} from '../../src/index.js'

it('leaves out rocks that cannot come here in time', () => {
  const { state, rng } = createGame({ seed: 'sight' })
  startPlayer(state, 'p', rng)
  const [ship] = state.ships.values()
  if (ship === undefined) throw new Error('No ship')
  const rockAt = (distance: number) =>
    spawnRock(state, pointAround(ship, 1, distance), ROCK_LARGE_SIZE, rng)
  const near = rockAt(2 * ROCK_RANGE - 0.01)
  rockAt(2 * ROCK_RANGE + 0.01)
  rockAt(Math.PI)
  expect(lookAround(state, ship).map(({ id }) => id)).toEqual([near.id])
})
