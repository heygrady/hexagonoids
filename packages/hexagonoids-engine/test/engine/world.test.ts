import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { lookAround } from '../../src/features/pilot/sightings.js'
import {
  ALONE_MOST_ROCKS,
  ALONE_ROCK_GROWTH,
  BULLET_TRAVEL_DISTANCE,
  copyGame,
  createGame,
  createRulePilot,
  createWorld,
  HOME,
  type EngineInstance,
  GLOBE_ROCKS,
  MAX_SPEED,
  pointAround,
  type PlayerInputState,
  RADIUS,
  resetIdCounter,
  rockAmount,
  rockSurface,
  ROCK_LARGE_SIZE,
  type SpatialPoint,
  spawnRock,
  startArena,
  startFromCopy,
  startPlayer,
  Vector3,
  type World,
  WORLDS,
  worldOf,
} from '../../src/index.js'

const ME = 'player-1'
const TICK = 1000 / 60
const NO_KEYS = { left: false, right: false, thrust: false, fire: false }
/** A small rock, a medium one and a large one, counted in large ones. */
const WORTH = [0.25, 0.5, 1] as const
const SMALLEST = worldOf('ultima')
const LARGEST = worldOf('magnus')
const PLACES = [
  { name: 'Ultima', world: SMALLEST },
  { name: 'Pale', world: worldOf('pale') },
  { name: 'Home', world: HOME },
  { name: 'Magnus', world: LARGEST },
]

const angle = (a: SpatialPoint, b: SpatialPoint) =>
  Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)))
const placeOf = ({ x, y, z }: SpatialPoint) => ({ x, y, z })

/** A game with a ship and nothing else in the world. */
function fly(world: World) {
  const engine = createGame({ seed: 'worlds', world })
  const { state, rng } = engine
  startPlayer(state, ME, rng)
  state.rockSupply = false
  const ship = state.ships.get(state.players.get(ME)?.shipId ?? '')
  if (ship === undefined) throw new Error('No ship')
  return { engine, ship }
}

const tick = (engine: EngineInstance, keys: Partial<PlayerInputState>) =>
  engine.tick({ [ME]: { ...NO_KEYS, ...keys } }, TICK)

beforeEach(() => {
  resetIdCounter()
})

describe('a world', () => {
  it('is exactly itself on Home', () => {
    expect(HOME).toEqual({
      id: 'home',
      radius: RADIUS,
      stretch: 1,
      surface: 1,
    })
    expect(worldOf('home')).toEqual(HOME)
    expect(createGame({ seed: 'home' }).state.world).toBe(HOME)
  })

  it('stays the same in a new game and in a copy', () => {
    const { state, rng } = createGame({ seed: 'copies', world: SMALLEST })
    startPlayer(state, ME, rng)
    startArena(state, ME, 0, rng)
    expect(state.world).toEqual(SMALLEST)

    const other = createGame({ seed: 'other' })
    startFromCopy(other.state, copyGame(state))
    expect(other.state.world).toEqual(SMALLEST)
  })
})

describe.each(PLACES)('on $name', ({ world }) => {
  it('a ship is as fast over the ground', () => {
    const { engine, ship } = fly(world)
    const speeds: number[] = []
    for (let i = 0; i < 600; i++) {
      const before = placeOf(ship)
      tick(engine, { thrust: true })
      speeds.push((angle(before, ship) * world.radius * 1000) / TICK)
    }
    expect(speeds.at(-1)).toBeCloseTo(MAX_SPEED * RADIUS, 4)

    // It also gets there in the same time.
    const { engine: atHome, ship: homeShip } = fly(HOME)
    for (const speed of speeds.slice(0, 120)) {
      const before = placeOf(homeShip)
      tick(atHome, { thrust: true })
      const there = (angle(before, homeShip) * RADIUS * 1000) / TICK
      expect(speed).toBeCloseTo(there, 4)
    }
  })

  it('a ship turns as fast', () => {
    const { engine, ship } = fly(world)
    const { yaw } = ship
    tick(engine, { right: true })
    const { engine: atHome, ship: homeShip } = fly(HOME)
    const { yaw: homeYaw } = homeShip
    tick(atHome, { right: true })
    expect(ship.yaw - yaw).toBe(homeShip.yaw - homeYaw)
  })

  it('a shot flies as far, and never comes round to the ship', () => {
    const { engine, ship } = fly(world)
    tick(engine, { fire: true })
    const [bullet] = engine.state.bullets.values()
    if (bullet === undefined) throw new Error('No shot')
    const start = placeOf(bullet)
    let last = start
    let furthest = 0
    while (engine.state.bullets.has(bullet.id)) {
      last = placeOf(bullet)
      furthest = Math.max(furthest, angle(ship, last))
      tick(engine, {})
    }
    const length = angle(start, last) * world.radius
    expect(length / RADIUS).toBeCloseTo(BULLET_TRAVEL_DISTANCE, 1)
    expect(furthest).toBeLessThan(Math.PI / 2)
    expect(angle(ship, last)).toBe(furthest)
  })

  it('a pilot sees the same lengths and speeds', () => {
    const { engine, ship } = fly(world)
    const place = pointAround(ship, 1, 1 / world.radius)
    const rock = spawnRock(engine.state, place, ROCK_LARGE_SIZE, engine.rng)
    rock.angularVelocity = Vector3.Zero()
    const [still] = lookAround(engine.state, ship)
    expect(still?.distance).toBeCloseTo(1 / RADIUS, 6)
    expect(Math.hypot(still?.ahead ?? 0, still?.right ?? 0)).toBeCloseTo(
      1 / RADIUS,
      6
    )

    // The rock comes right at the ship, as fast as a shot. Where it is, the ground is not quite flat to the ship.
    rock.angularVelocity = Vector3.Cross(
      new Vector3(rock.x, rock.y, rock.z),
      new Vector3(ship.x, ship.y, ship.z)
    )
      .normalize()
      .scale(MAX_SPEED * world.stretch)
    const [moving] = lookAround(engine.state, ship)
    expect(
      Math.hypot(moving?.speedAhead ?? 0, moving?.speedRight ?? 0)
    ).toBeCloseTo(MAX_SPEED * Math.cos(1 / world.radius), 6)
  })

  it('everybody comes from there, until somebody says otherwise', () => {
    const { state, rng } = createGame({ seed: 'home', world })
    startArena(state, ME, 2, rng)
    const worlds = () => [...state.players.values()].map(({ from }) => from)
    expect(worlds()).toEqual([world.id, world.id, world.id])

    const envoy = state.players.get('opponent-1')
    if (envoy === undefined) throw new Error('No opponent')
    envoy.from = 'brim'
    const other = createGame({ seed: 'other' })
    startFromCopy(other.state, copyGame(state))
    expect(other.state.players.get('opponent-1')?.from).toBe('brim')
  })

  it('is as full of rock for its size', () => {
    const { state, rng } = createGame({ seed: 'full', world })
    startArena(state, ME, 1, rng, GLOBE_ROCKS)
    const wanted = GLOBE_ROCKS * rockSurface(world.surface)
    let amount = 0
    for (const { size } of state.rocks.values()) amount += WORTH[size]
    expect(amount).toBeGreaterThan(wanted - 1)
    expect(amount).toBeLessThan(wanted + 1)
  })

  it('gets fuller as fast for a player who is alone', () => {
    const { state, rng } = createGame({ seed: 'fuller', world })
    startArena(state, ME, 0, rng, GLOBE_ROCKS)
    const atMinute = (minute: number) => {
      state.now = minute * 60_000
      return rockAmount(state) / rockSurface(world.surface)
    }
    expect(atMinute(0)).toBeCloseTo(GLOBE_ROCKS)
    expect(atMinute(2)).toBeCloseTo(GLOBE_ROCKS * (1 + 2 * ALONE_ROCK_GROWTH))
    expect(atMinute(1000)).toBeCloseTo(ALONE_MOST_ROCKS)
  })

  it.each([0, 3])(
    'a pilot can play a whole minute with %i others',
    (others) => {
      const { state, rng, tick } = createGame({ seed: 'minute', world })
      startArena(state, ME, others, rng)
      const pilot = createRulePilot(rng)
      for (let i = 0; i < 60 * 60; i++) {
        tick({ [ME]: pilot.fly(state, ME) }, TICK)
      }
      expect(state.rocks.size).toBeGreaterThan(0)
      for (const { x, y, z } of state.rocks.values()) {
        expect(Math.hypot(x, y, z)).toBeCloseTo(1, 4)
      }
    }
  )
})

describe('the catalogue', () => {
  const worlds = Object.values(WORLDS)

  it('has the smallest first, and all from 2.2 to 9.1', () => {
    const radii = worlds.map(({ radius }) => radius)
    expect(radii).toEqual(radii.toSorted((a, b) => a - b))
    expect(radii.at(0)).toBe(2.2)
    expect(radii.at(-1)).toBe(9.1)
  })

  it('has a name for each id', () => {
    for (const [id, { name }] of Object.entries(WORLDS)) {
      expect(name.toLowerCase()).toBe(id)
    }
  })
})

it('uses a gentle sub-linear surface curve on small worlds and exact surface on large worlds', () => {
  const ultima = worldOf('ultima')
  const pale = worldOf('pale')
  const deep = worldOf('deep')
  expect(rockSurface(ultima.surface)).toBeGreaterThan(ultima.surface * 1.5)
  expect(rockSurface(pale.surface)).toBeGreaterThan(pale.surface * 1.35)
  expect(rockSurface(HOME.surface)).toBe(1)
  expect(rockSurface(deep.surface)).toBe(deep.surface)
  expect(rockSurface(LARGEST.surface)).toBe(LARGEST.surface)
})

it('a very small world ends on its other side', () => {
  const { state, rng } = createGame({
    seed: 'tiny',
    world: createWorld('ultima', 0.8),
  })
  startArena(state, ME, 3, rng)
  expect(state.players.size).toBe(4)
})
