import { describe, expect, it } from 'vite-plus/test'
import {
  createGame,
  type SpatialPoint,
  spawnWave,
  startPlayer,
} from '../../../src/index.js'

const DEGREES = 180 / Math.PI
const PLAYER_ID = 'p1'

/** The angle between two places on the globe, in degrees. */
const angle = (a: SpatialPoint, b: SpatialPoint) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) * DEGREES

const start = (seed: string) => {
  const game = createGame({ seed })
  startPlayer(game.state, PLAYER_ID, game.rng)
  const [ship] = game.state.ships.values()
  if (ship == null) throw new Error('no ship')
  return { ...game, ship }
}

const places = ({ state }: ReturnType<typeof start>) =>
  [...state.rocks.values()].map(({ x, y, z }) => ({ x, y, z }))

describe('where new rocks start', () => {
  const seeds = Array.from({ length: 50 }, (_, i) => `wave-${i}`)

  it('moves a rock that the player would see further out, and leaves the others', () => {
    let moved = 0
    for (const seed of seeds) {
      const before = start(seed)
      before.tick({}, 33)
      const after = start(seed)
      // The first wave comes with the first tick. This screen shows 30 degrees around the ship.
      const isRockOnScreen = (point: SpatialPoint) =>
        angle(point, after.ship) < 30
      after.tick({}, 33, { isRockOnScreen })

      const oldPlaces = places(before)
      const newPlaces = places(after)
      expect(newPlaces).toHaveLength(oldPlaces.length)
      newPlaces.forEach((place, i) => {
        const old = oldPlaces[i]
        if (old == null) throw new Error('no such rock')
        // A rock flies for one step before the end of the tick.
        const distance = angle(place, after.ship)
        expect(distance).toBeGreaterThan(29.8)
        if (angle(old, before.ship) > 30.2) {
          expect(angle(place, old)).toBeLessThan(0.01)
        } else {
          moved++
          expect(distance).toBeLessThan(33)
        }
      })
    }
    expect(moved).toBeGreaterThan(20)
  })

  it('gives up when no place is hidden', () => {
    const { state, rng, ship } = start('all-seeing')
    spawnWave(state, ship, rng, { isRockOnScreen: () => true })
    expect(state.rocks.size).toBeGreaterThan(0)
  })
})
