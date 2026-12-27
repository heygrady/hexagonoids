import { createRNG, type RNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { dot, randomPointNear } from '../../src/features/engine/maths/points.js'
import type { EngineHooks, GameState, SpatialPoint } from '../../src/index.js'
import {
  advanceGameTime,
  type CollisionPair,
  createGame,
  detectCollisions,
  fireBullet,
  greatCircleDistance,
  handleCollisions,
  killPlayer,
  RADIUS,
  BULLET_RADIUS,
  pointAround,
  ROCK_LARGE_RADIUS,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
  resetIdCounter,
  SHIP_REGENERATION_GRACE_PERIOD,
  spawnRock,
  spawnShip,
  startPlayer,
  step,
} from '../../src/index.js'
import { createTestRng } from '../helpers/createTestRng.js'
import { entityPoint, pointFromLatLng } from '../helpers/points.js'

describe('collision detection', () => {
  let game: GameState
  let rng: RNG

  beforeEach(() => {
    resetIdCounter()
    const result = createGame({ seed: 'test' })
    game = result.state
    rng = createTestRng()
  })

  describe('greatCircleDistance', () => {
    it('returns 0 for identical positions', () => {
      const d = greatCircleDistance(10, 20, 10, 20, RADIUS)
      expect(d).toBeCloseTo(0)
    })

    it('returns correct distance for 90 degrees on equator', () => {
      const d = greatCircleDistance(0, 0, 0, 90, RADIUS)
      const expected = (RADIUS * Math.PI) / 2
      expect(d).toBeCloseTo(expected, 3)
    })

    it('returns correct distance for poles', () => {
      const d = greatCircleDistance(90, 0, -90, 0, RADIUS)
      const expected = RADIUS * Math.PI
      expect(d).toBeCloseTo(expected, 3)
    })
  })

  describe('detectCollisions — bullet-rock', () => {
    it('detects collision when bullet overlaps rock', () => {
      const ship = spawnShip(game, 'p1', pointFromLatLng(0, 0), rng)
      const rock = spawnRock(game, pointFromLatLng(0, 0), ROCK_LARGE_SIZE, rng)

      // Place a bullet at the rock's position
      const bullet = {
        id: 'test-bullet',
        orientation: rock.orientation.clone(),
        ...entityPoint(rock),
        angularVelocity: ship.angularVelocity.clone(),
        firedAt: game.now,
        isFromAfar: false,
        playerId: ship.playerId,
      }
      game.bullets.set(bullet.id, bullet)

      const pairs = detectCollisions(game)
      const bulletRock = pairs.filter((p) => p.type === 'bullet-rock')
      expect(bulletRock.length).toBe(1)
      expect(bulletRock[0]!.a.id).toBe('test-bullet')
      expect(bulletRock[0]!.b.id).toBe(rock.id)
    })

    it('does not detect collision when far apart', () => {
      const ship = spawnShip(game, 'p1', pointFromLatLng(0, 0), rng)
      spawnRock(game, pointFromLatLng(45, 90), ROCK_LARGE_SIZE, rng)

      const bullet = {
        id: 'test-bullet',
        orientation: ship.orientation.clone(),
        ...pointFromLatLng(0, 0),
        angularVelocity: ship.angularVelocity.clone(),
        firedAt: game.now,
        isFromAfar: false,
        playerId: ship.playerId,
      }
      game.bullets.set(bullet.id, bullet)

      const pairs = detectCollisions(game)
      expect(pairs.filter((p) => p.type === 'bullet-rock').length).toBe(0)
    })
  })

  describe('detectCollisions — ship-rock', () => {
    it('detects collision when overlapping', () => {
      const ship = spawnShip(game, 'p1', pointFromLatLng(10, 20), rng)
      spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)

      const pairs = detectCollisions(game)
      const shipRock = pairs.filter((p) => p.type === 'ship-rock')
      expect(shipRock.length).toBe(1)
    })

    it('does not detect collision when far apart', () => {
      spawnShip(game, 'p1', pointFromLatLng(0, 0), rng)
      spawnRock(game, pointFromLatLng(45, 90), ROCK_LARGE_SIZE, rng)

      const pairs = detectCollisions(game)
      expect(pairs.filter((p) => p.type === 'ship-rock').length).toBe(0)
    })

    it('respects grace period for recently regenerated ships', () => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')!
      player.regeneratedAt = game.now

      const ship = game.ships.get(player.shipId!)!
      spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)

      const pairs = detectCollisions(game)
      expect(pairs.filter((p) => p.type === 'ship-rock').length).toBe(0)
    })

    it('detects collision after grace period expires', () => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')!
      player.regeneratedAt = game.now

      const ship = game.ships.get(player.shipId!)!
      spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)

      // Advance past grace period
      advanceGameTime(game, SHIP_REGENERATION_GRACE_PERIOD + 100)

      const pairs = detectCollisions(game)
      expect(pairs.filter((p) => p.type === 'ship-rock').length).toBe(1)
    })
  })

  describe('how close things have to come', () => {
    const SIZES = [
      [0, ROCK_SMALL_RADIUS],
      [1, ROCK_MEDIUM_RADIUS],
      [2, ROCK_LARGE_RADIUS],
    ] as const

    it.each(SIZES)('touches a rock of size %i at its edge', (size, radius) => {
      const ship = spawnShip(game, 'p1', pointFromLatLng(80, 170), rng)
      const bullet = fireBullet(game, ship, rng)
      if (bullet == null) throw new Error('no bullet')
      /** What a rock touches, at this distance from the ship or from the bullet. */
      const touched = (
        from: { x: number; y: number; z: number },
        gap: number
      ) => {
        game.rocks.clear()
        const place = pointAround(from, 1, gap / RADIUS)
        spawnRock(game, place, size, rng)
        return detectCollisions(game).map(({ type }) => type)
      }
      const reachOfShip = SHIP_RADIUS + radius
      expect(touched(ship, reachOfShip * 0.999)).toContain('ship-rock')
      expect(touched(ship, reachOfShip * 1.001)).not.toContain('ship-rock')
      const reachOfBullet = BULLET_RADIUS + radius
      expect(touched(bullet, reachOfBullet * 0.999)).toContain('bullet-rock')
      expect(touched(bullet, reachOfBullet * 1.001)).not.toContain(
        'bullet-rock'
      )
    })
  })

  describe('a world full of rocks', () => {
    const RADII = [ROCK_SMALL_RADIUS, ROCK_MEDIUM_RADIUS, ROCK_LARGE_RADIUS]
    const NEAR = { x: 0, y: 1, z: 0 }

    it('finds what a look at every pair finds', () => {
      // The second world has fewer rocks, and must not see those of the first.
      for (const count of [200, 12]) {
        const { state } = createGame()
        const rng = createRNG(`world:${count}`)
        for (let i = 0; i < count; i++) {
          const size = ([0, 1, 2] as const)[i % 3] ?? 0
          spawnRock(state, randomPointNear(NEAR, 0.5, rng), size, rng)
        }
        for (let i = 0; i < 20; i++) {
          const at = randomPointNear(NEAR, 0.5, rng)
          fireBullet(state, spawnShip(state, `p${i}`, at, rng), rng)
        }
        const rocksThatTouch = (thing: SpatialPoint, radius: number) =>
          [...state.rocks.values()]
            .filter((rock) => {
              const reach = (radius + (RADII[rock.size] ?? 0)) / RADIUS
              return dot(rock, thing) >= Math.cos(reach)
            })
            .map(({ id }) => id)
        const expected = [
          ...[...state.bullets.values()].flatMap((bullet) =>
            rocksThatTouch(bullet, BULLET_RADIUS)
              .slice(0, 1)
              .map((rock) => [bullet.id, rock])
          ),
          ...[...state.ships.values()].flatMap((ship) =>
            rocksThatTouch(ship, SHIP_RADIUS).map((rock) => [ship.id, rock])
          ),
        ]
        if (count === 200) expect(expected.length).toBeGreaterThan(20)
        const found = detectCollisions(state)
          .filter(({ b }) => b.type === 'rock')
          .map(({ a, b }) => [a.id, b.id])
        expect(found).toEqual(expected)
      }
    })
  })

  describe('several rocks on one ship or bullet', () => {
    const DT = 1000 / 60

    /** A player's ship, with with `count` large rocks on top of it. */
    const startUnderRocks = (count: number) => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')
      const ship = game.ships.get(player?.shipId ?? '')
      if (player == null || ship == null) throw new Error('no ship')
      advanceGameTime(game, SHIP_REGENERATION_GRACE_PERIOD + 100)
      const rocks = Array.from({ length: count }, () =>
        spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)
      )
      return { player, ship, rocks }
    }

    it('reports every rock that touches the ship', () => {
      const { ship, rocks } = startUnderRocks(3)
      const pairs = detectCollisions(game)
      expect(pairs.map((p) => [p.type, p.a.id, p.b.id])).toEqual(
        rocks.map((rock) => ['ship-rock', ship.id, rock.id])
      )
    })

    it('reports one rock for each bullet', () => {
      const { ship, rocks } = startUnderRocks(3)
      game.ships.delete(ship.id)
      fireBullet(game, ship, rng)
      const pairs = detectCollisions(game)
      expect(pairs.map((p) => [p.type, p.b.id])).toEqual([
        ['bullet-rock', rocks[0]?.id],
      ])
    })

    it('crashes on the second rock when the hook turns down the first', () => {
      const { player, rocks } = startUnderRocks(2)
      const asked: string[] = []
      const hooks: EngineHooks = {
        onPlayerDied: vi.fn(),
        verifyCollision: (_ship, rock) => {
          asked.push(rock.id)
          return rock.id !== rocks[0]?.id
        },
      }
      step(game, {}, DT, rng, hooks)
      expect(asked).toEqual(rocks.map((rock) => rock.id))
      expect(hooks.onPlayerDied).toHaveBeenCalledOnce()
      expect(player.alive).toBe(false)
    })

    it('kills a ship once in a tick without a hook to ask', () => {
      const { player } = startUnderRocks(3)
      const hooks: EngineHooks = { onCollision: vi.fn(), onPlayerDied: vi.fn() }
      step(game, {}, DT, rng, hooks)
      expect(hooks.onCollision).toHaveBeenCalledOnce()
      expect(hooks.onPlayerDied).toHaveBeenCalledOnce()
      expect(player.alive).toBe(false)
    })
  })

  describe('handleCollisions', () => {
    it('bullet-rock: destroys bullet, splits rock, scores player', () => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')!
      const ship = game.ships.get(player.shipId!)!

      const rock = spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)

      const bullet = {
        id: 'test-bullet',
        orientation: rock.orientation.clone(),
        ...entityPoint(rock),
        angularVelocity: ship.angularVelocity.clone(),
        firedAt: game.now,
        isFromAfar: false,
        playerId: ship.playerId,
      }
      game.bullets.set(bullet.id, bullet)

      const hooks: EngineHooks = {
        onCollision: vi.fn(),
        onScoreChanged: vi.fn(),
      }

      const pairs: CollisionPair[] = [
        {
          a: { id: 'test-bullet', type: 'bullet' },
          b: { id: rock.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ]

      const initialScore = player.score
      handleCollisions(game, pairs, rng, hooks)

      expect(game.bullets.has('test-bullet')).toBe(false)
      expect(game.rocks.has(rock.id)).toBe(false)
      expect(game.rocks.size).toBe(2) // Split into 2 medium
      expect(player.score).toBe(initialScore + rock.value)
      expect(hooks.onCollision).toHaveBeenCalledOnce()
      expect(hooks.onScoreChanged).toHaveBeenCalledOnce()
    })

    it('bullet-rock: scores when the ship that fired is gone', () => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')!
      const ship = game.ships.get(player.shipId!)!
      const bullet = fireBullet(game, ship, rng)!
      const rock = spawnRock(game, entityPoint(bullet), ROCK_LARGE_SIZE, rng)
      const hooks: EngineHooks = { onScoreChanged: vi.fn() }

      killPlayer(game, 'p1')
      handleCollisions(game, detectCollisions(game), rng, hooks)

      expect(player.shipId).toBeNull()
      expect(player.score).toBe(rock.value)
      expect(hooks.onScoreChanged).toHaveBeenCalledWith(
        'p1',
        rock.value,
        rock.value
      )
    })

    it('ship-rock: kills player, fires hooks', () => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')!
      const ship = game.ships.get(player.shipId!)!

      const rock = spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)

      const hooks: EngineHooks = {
        onCollision: vi.fn(),
        onPlayerDied: vi.fn(),
      }

      const pairs: CollisionPair[] = [
        {
          a: { id: ship.id, type: 'ship' },
          b: { id: rock.id, type: 'rock' },
          type: 'ship-rock',
        },
      ]

      handleCollisions(game, pairs, rng, hooks)

      expect(player.alive).toBe(false)
      expect(player.shipId).toBeNull()
      expect(hooks.onCollision).toHaveBeenCalledOnce()
      expect(hooks.onPlayerDied).toHaveBeenCalledWith('p1')
    })

    it('ship-rock with 0 lives: fires game over hook', () => {
      startPlayer(game, 'p1', rng)
      const player = game.players.get('p1')!
      player.lives = 0
      const ship = game.ships.get(player.shipId!)!

      const rock = spawnRock(game, entityPoint(ship), ROCK_LARGE_SIZE, rng)

      const hooks: EngineHooks = {
        onCollision: vi.fn(),
        onPlayerDied: vi.fn(),
        onGameOver: vi.fn(),
      }

      const pairs: CollisionPair[] = [
        {
          a: { id: ship.id, type: 'ship' },
          b: { id: rock.id, type: 'rock' },
          type: 'ship-rock',
        },
      ]

      handleCollisions(game, pairs, rng, hooks)

      expect(game.endedAt).toBe(game.now)
      expect(hooks.onGameOver).toHaveBeenCalledWith('p1')
    })
  })
})
