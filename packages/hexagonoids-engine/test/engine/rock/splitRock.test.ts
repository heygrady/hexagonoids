import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { RNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createGame,
  type GameState,
  moveRock,
  ROCK_LARGE_SIZE,
  type RockState,
  SPLIT_HEADING_OFFSET,
  SPLIT_ROLL_DISTANCE,
  spawnRock,
  splitRock,
} from '../../../src/index.js'

const point = ({ x, y, z }: RockState) => new Vector3(x, y, z)
/** Which way a rock flies: its place turns around its angular velocity. */
const travel = (rock: RockState) =>
  Vector3.Cross(rock.angularVelocity, point(rock)).normalize()

describe('splitRock', () => {
  let game: GameState
  let rng: RNG

  beforeEach(() => {
    const created = createGame({ seed: 'split' })
    game = created.state
    rng = created.rng
  })

  /** Splits a rock somewhere on the globe, after it has flown for a while. */
  const split = () => {
    game.rocks.clear()
    const place = new Vector3(
      rng.gen() - 0.5,
      rng.gen() - 0.5,
      rng.gen() - 0.5
    ).normalize()
    const rock = spawnRock(game, place, ROCK_LARGE_SIZE, rng)
    const seconds = Math.floor(rng.gen() * 20)
    for (let i = 0; i < seconds; i++) moveRock(rock, 1000)
    splitRock(game, rock, rng)
    const side = Vector3.Cross(point(rock), travel(rock))
    return { rock, side, pieces: [...game.rocks.values()] }
  }

  it('sends each piece off to the side that it starts on', () => {
    for (let i = 0; i < 500; i++) {
      const { side, pieces } = split()
      const starts = pieces.map((piece) => Vector3.Dot(point(piece), side))
      const turns = pieces.map((piece) => Vector3.Dot(travel(piece), side))
      expect(starts.map(Math.sign)).toEqual(turns.map(Math.sign))
      expect(starts.map(Math.sign)).toContain(1)
      expect(starts.map(Math.sign)).toContain(-1)
    }
  })

  it('keeps the pieces as close, and their paths as spread, as the constants say', () => {
    for (let i = 0; i < 500; i++) {
      const { rock, pieces } = split()
      for (const piece of pieces) {
        const moved = Math.acos(Vector3.Dot(point(piece), point(rock)))
        expect(moved).toBeGreaterThan(SPLIT_ROLL_DISTANCE * 0.999)
        expect(moved).toBeLessThan(SPLIT_ROLL_DISTANCE * 1.501)
        const turned = Math.acos(Vector3.Dot(travel(piece), travel(rock)))
        expect(turned).toBeGreaterThan(SPLIT_HEADING_OFFSET * 0.449)
        expect(turned).toBeLessThan(SPLIT_HEADING_OFFSET * 1.001)
      }
    }
  })

  it('sends a piece straight on, along a great circle', () => {
    for (let i = 0; i < 100; i++) {
      for (const piece of split().pieces) {
        const axis = piece.angularVelocity.clone().normalize()
        expect(Vector3.Dot(axis, point(piece))).toBeCloseTo(0, 5)
      }
    }
  })

  it('splits a rock that stands still', () => {
    const rock = spawnRock(game, { x: 0, y: 1, z: 0 }, ROCK_LARGE_SIZE, rng)
    rock.angularVelocity.setAll(0)
    splitRock(game, rock, rng)
    const pieces = [...game.rocks.values()]
    expect(pieces).toHaveLength(2)
    for (const piece of pieces) {
      expect(point(piece).length()).toBeCloseTo(1, 5)
      expect(piece.angularVelocity.length()).toBeGreaterThan(0)
    }
  })
})
