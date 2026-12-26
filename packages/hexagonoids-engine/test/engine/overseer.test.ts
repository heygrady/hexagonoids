import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { lookAround } from '../../src/features/pilot/sightings.js'
import {
  ARENA_ENTRY_PERIOD,
  ARENA_RETURN_PERIOD,
  createGame,
  createOpponentPilots,
  createRulePilot,
  type EngineHooks,
  type EngineInstance,
  fireBullet,
  type GameState,
  GLOBE_ROCKS,
  killPlayer,
  pointAround,
  resetIdCounter,
  restartGame,
  ROCK_LARGE_SIZE,
  ROCK_SMALL_SIZE,
  type RockState,
  SHIP_REGENERATION_GRACE_PERIOD,
  type ShipState,
  type SpatialPoint,
  spawnRock,
  startOverseer,
  unitPointToQuaternion,
  Vector3,
} from '../../src/index.js'

const ME = 'player-1'
const TICK = 16
const DEG = Math.PI / 180

let engine: EngineInstance
let state: GameState

const play = (milliseconds: number, hooks?: EngineHooks) => {
  for (let ms = 0; ms < milliseconds; ms += TICK) engine.tick({}, TICK, hooks)
}

const shipOf = (playerId: string): ShipState => {
  const ship = state.ships.get(state.players.get(playerId)?.shipId ?? '')
  if (ship === undefined) throw new Error(`${playerId} has no ship`)
  return ship
}

const angleBetween = (a: SpatialPoint, b: SpatialPoint) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))

/** Put a ship somewhere, and let it rest there. */
const moveTo = (ship: ShipState, { x, y, z }: SpatialPoint) => {
  Object.assign(ship, { x, y, z, yaw: 0 })
  ship.orientation = unitPointToQuaternion(x, y, z)
  ship.angularVelocity = Vector3.Zero()
}

/** A world whose pilots have all come in and can be hit, without rocks. */
const startCalm = (pilots: number) => {
  state.rockSupply = false
  startOverseer(state, ME, pilots, engine.rng)
  play(ARENA_ENTRY_PERIOD + SHIP_REGENERATION_GRACE_PERIOD + TICK, {
    verifyCollision: () => false,
  })
  expect(state.ships.size).toBe(pilots + 1)
}

const WORTH = [0.25, 0.5, 1] as const
const amountOf = (rocks: Iterable<RockState>) =>
  [...rocks].reduce((sum, { size }) => sum + WORTH[size], 0)

beforeEach(() => {
  resetIdCounter()
  engine = createGame({ seed: 'overseer' })
  state = engine.state
})

describe('the overseer', () => {
  it('is hit by no ship, no rock and no shot', () => {
    startCalm(1)
    const me = shipOf(ME)
    const pilot = shipOf('opponent-1')
    moveTo(pilot, me)
    engine.tick({}, 0)
    expect(state.ships.size).toBe(2)

    moveTo(pilot, pointAround(me, 0, 0.5))
    spawnRock(state, me, ROCK_LARGE_SIZE, engine.rng)
    engine.tick({}, 0)
    expect(state.ships.size).toBe(2)
    expect(state.rocks.size).toBe(1)

    const bullet = fireBullet(state, pilot, engine.rng)
    if (bullet === null) throw new Error('No bullet')
    state.rocks.clear()
    Object.assign(bullet, { x: me.x, y: me.y, z: me.z })
    bullet.orientation = me.orientation.clone()
    engine.tick({}, 0)
    expect(state.ships.size).toBe(2)
    expect(state.bullets.size).toBe(1)
  })

  it('shoots rocks and ships', () => {
    startCalm(1)
    const me = shipOf(ME)
    const pilot = shipOf('opponent-1')
    const shoot = (target: SpatialPoint) => {
      me.firedAt = null
      const bullet = fireBullet(state, me, engine.rng)
      if (bullet === null) throw new Error('No bullet')
      const { x, y, z } = target
      bullet.orientation = unitPointToQuaternion(x, y, z)
      Object.assign(bullet, { x, y, z })
      engine.tick({}, 0)
    }
    const rock = spawnRock(
      state,
      pointAround(pilot, 1, 1),
      ROCK_LARGE_SIZE,
      engine.rng
    )
    shoot(rock)
    expect(state.rocks.has(rock.id)).toBe(false)
    expect(state.rocks.size).toBe(2)
    shoot(pilot)
    expect(state.players.get('opponent-1')?.alive).toBe(false)
    expect(state.endedAt).toBeNull()
  })

  it('is seen by no pilot, and changes nothing that they do', () => {
    startCalm(2)
    const [pilot, other] = [shipOf('opponent-1'), shipOf('opponent-2')]
    moveTo(shipOf(ME), pointAround(pilot, 1, 0.1))
    expect(lookAround(state, pilot).map(({ id }) => id)).toEqual([other.id])
  })
})

describe('the pilots', () => {
  it('come in one after another, all over the globe, off screen and with room', () => {
    const seen = pointAround({ x: 0, y: 1, z: 0 }, 0, 0)
    const isRockOnScreen = (point: SpatialPoint) =>
      angleBetween(point, seen) < 30 * DEG
    startOverseer(state, ME, 30, engine.rng)
    const cameAt = new Set<number>()
    const places: SpatialPoint[] = []
    const room: number[] = []
    const apart: number[] = []
    play(ARENA_ENTRY_PERIOD + TICK, {
      isRockOnScreen,
      verifyCollision: () => false,
      onPlayerRegenerated: (id) => {
        cameAt.add(state.now)
        const ship = shipOf(id)
        places.push({ x: ship.x, y: ship.y, z: ship.z })
        for (const rock of state.rocks.values()) {
          room.push(angleBetween(ship, rock))
        }
        for (const other of state.ships.values()) {
          if (other !== ship) apart.push(angleBetween(ship, other))
        }
        expect(ship.angularVelocity.length()).toBeGreaterThan(0)
      },
    })
    expect(cameAt.size).toBe(30)
    expect(places.some(isRockOnScreen)).toBe(false)
    expect(Math.min(...room)).toBeGreaterThan(7.9 * DEG)
    expect(Math.min(...apart)).toBeGreaterThan(14 * DEG)
    // All eight eighths of the globe have some.
    const eighths = places.map(({ x, y, z }) => `${x > 0}${y > 0}${z > 0}`)
    expect(new Set(eighths).size).toBe(8)
  })

  it('come back after a while, wherever the overseer is', () => {
    startCalm(3)
    killPlayer(state, 'opponent-2')
    play(ARENA_RETURN_PERIOD - 2 * TICK)
    expect(state.players.get('opponent-2')?.alive).toBe(false)
    play(3 * TICK)
    expect(state.players.get('opponent-2')?.alive).toBe(true)
  })

  it('stay where they fly, and can shoot everywhere', () => {
    startCalm(1)
    const pilot = shipOf('opponent-1')
    moveTo(shipOf(ME), pointAround(pilot, 0, 3))
    const { x, y, z } = pilot
    pilot.angularVelocity = Vector3.Zero()
    const keys = { left: false, right: false, thrust: false, fire: true }
    engine.tick({ 'opponent-1': keys }, TICK)
    expect(state.bullets.size).toBe(1)
    expect(angleBetween(pilot, { x, y, z })).toBeLessThan(0.01)
  })
})

describe('the rocks', () => {
  it('fill the globe from the start, as many as the setting says', () => {
    for (const rocks of [20, 32, 48]) {
      startOverseer(state, ME, 10, engine.rng, rocks)
      expect(amountOf(state.rocks.values())).toBeGreaterThanOrEqual(rocks)
      expect(amountOf(state.rocks.values())).toBeLessThan(rocks + 1)
      const north = [...state.rocks.values()].filter(({ y }) => y > 0).length
      expect(north / state.rocks.size).toBeGreaterThan(0.25)
      expect(north / state.rocks.size).toBeLessThan(0.75)
    }
  })

  it('never run out, and never add up, while the pilots shoot them', () => {
    startOverseer(state, ME, 10, engine.rng)
    const pilots = createOpponentPilots(() => createRulePilot(engine.rng))
    const before = new Set(state.rocks.keys())
    const amounts: number[] = []
    for (let ms = 0; ms < 60_000; ms += 33) {
      engine.tick(pilots(state), 33)
      amounts.push(amountOf(state.rocks.values()))
    }
    // It is one large rock short at most. What was there at the start can be a little more.
    expect(Math.min(...amounts)).toBeGreaterThan(GLOBE_ROCKS - 1)
    expect(Math.max(...amounts)).toBeLessThan(GLOBE_ROCKS + 1)
    const old = [...state.rocks.keys()].filter((id) => before.has(id))
    expect(old.length).toBeLessThan(before.size)
  })

  it('are not all small, however few of those the pilots hit', () => {
    startCalm(1)
    state.rockSupply = true
    state.globeRocks = 12
    const small = Array.from({ length: 40 }, (_, i) =>
      spawnRock(
        state,
        pointAround(shipOf('opponent-1'), i, 1 + i / 30),
        ROCK_SMALL_SIZE,
        engine.rng
      )
    )
    const kept = new Set<SpatialPoint>(small.slice(0, 3))
    engine.tick({}, 0, { isRockOnScreen: (point) => kept.has(point) })
    // A third of 12 large rocks is 16 small ones: the newest, and the three that somebody looks at.
    const left = small.filter(({ id }) => state.rocks.has(id))
    expect(left).toEqual([...kept, ...small.slice(-13)])
    expect(state.rocks.size).toBe(16 + 8)
  })

  it('come in off screen and away from the ships', () => {
    startCalm(5)
    state.rockSupply = true
    const eye = shipOf(ME)
    const isRockOnScreen = (point: SpatialPoint) =>
      angleBetween(point, eye) < 30 * DEG
    state.globeRocks = 20
    engine.tick({}, 0, { isRockOnScreen })
    expect(state.rocks.size).toBe(20)
    for (const rock of state.rocks.values()) {
      expect(rock.size).toBe(ROCK_LARGE_SIZE)
      for (const ship of state.ships.values()) {
        const room = ship === eye ? 30 : 10
        expect(angleBetween(rock, ship)).toBeGreaterThan(room * DEG)
      }
    }
  })

  it('do not come in when an exercise places its own', () => {
    startCalm(1)
    play(100)
    expect(state.rocks.size).toBe(0)
  })
})

it('leaves nothing behind for other games', () => {
  startOverseer(state, ME, 5, engine.rng)
  restartGame(state, ME, engine.rng)
  expect(state.mode).toBe('single')

  // Observe mode starts its games this way.
  startOverseer(state, ME, 5, engine.rng)
  engine.reseed('next', ME)
  expect(state.mode).toBe('single')
  spawnRock(state, shipOf(ME), ROCK_LARGE_SIZE, engine.rng)
  engine.tick({}, 0)
  expect(state.players.get(ME)?.alive).toBe(false)
})
