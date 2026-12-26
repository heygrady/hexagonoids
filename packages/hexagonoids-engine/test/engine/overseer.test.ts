import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { lookAround } from '../../src/features/pilot/sightings.js'
import {
  ARENA_ENTRY_PERIOD,
  ARENA_RETURN_PERIOD,
  createGame,
  type EngineHooks,
  type EngineInstance,
  fireBullet,
  type GameState,
  killPlayer,
  pointAround,
  resetIdCounter,
  restartGame,
  ROCK_LARGE_SIZE,
  SHIP_REGENERATION_GRACE_PERIOD,
  type ShipState,
  type SpatialPoint,
  spawnRock,
  setOpponents,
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
  it('come in one after another, all over the globe and with room', () => {
    startOverseer(state, ME, 30, engine.rng)
    const cameAt = new Set<number>()
    const places: SpatialPoint[] = []
    const room: number[] = []
    const apart: number[] = []
    play(ARENA_ENTRY_PERIOD + TICK, {
      verifyCollision: () => false,
      onPlayerRegenerated: (id) => {
        cameAt.add(state.now)
        const ship = shipOf(id)
        places.push({ x: ship.x, y: ship.y, z: ship.z })
        for (const rock of state.rocks.values()) {
          room.push(angleBetween(ship, rock))
        }
        for (const other of state.ships.values()) {
          if (other !== ship && other !== shipOf(ME))
            apart.push(angleBetween(ship, other))
        }
      },
    })
    expect(cameAt.size).toBe(30)
    expect(Math.min(...room)).toBeGreaterThan(7.9 * DEG)
    expect(Math.min(...apart)).toBeGreaterThan(14 * DEG)
    // All eight eighths of the globe have some.
    const eighths = places.map(({ x, y, z }) => `${x > 0}${y > 0}${z > 0}`)
    expect(new Set(eighths).size).toBe(8)
  })

  it('come in as often around the overseer as anywhere else', () => {
    const near = 40 * DEG
    const isRockOnScreen = (point: SpatialPoint) =>
      angleBetween(point, shipOf(ME)) < near
    startCalm(30)
    let [all, here] = [0, 0]
    for (let i = 0; i < 20; i++) {
      for (const id of state.players.keys()) {
        if (id !== ME) killPlayer(state, id)
      }
      engine.tick({}, ARENA_RETURN_PERIOD, {
        isRockOnScreen,
        onPlayerRegenerated: (id) => {
          all++
          if (isRockOnScreen(shipOf(id))) here++
        },
      })
    }
    expect(all).toBe(600)
    const shareOfGlobe = (1 - Math.cos(near)) / 2
    expect(here / all / shareOfGlobe).toBeGreaterThan(0.85)
    expect(here / all / shareOfGlobe).toBeLessThan(1.15)
  })

  it('come back after a while, wherever the overseer is', () => {
    startCalm(3)
    killPlayer(state, 'opponent-2')
    play(ARENA_RETURN_PERIOD - 2 * TICK)
    expect(state.players.get('opponent-2')?.alive).toBe(false)
    play(3 * TICK)
    expect(state.players.get('opponent-2')?.alive).toBe(true)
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

it('gets more and fewer pilots while it goes on', () => {
  startCalm(5)
  const five = [...state.ships.values()]
  setOpponents(state, 8)
  expect([...state.ships.values()]).toEqual(five)
  expect(state.players.size).toBe(9)
  play(ARENA_ENTRY_PERIOD + TICK)
  expect(state.ships.size).toBe(9)

  setOpponents(state, 2)
  expect([...state.players.keys()]).toEqual([ME, 'opponent-1', 'opponent-2'])
  expect([...state.ships.values()]).toEqual(five.slice(0, 3))
  setOpponents(state, 2)
  expect(state.ships.size).toBe(3)
})
