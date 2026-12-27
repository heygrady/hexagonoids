import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  ALONE_MOST_ROCKS,
  ALONE_ROCK_GROWTH,
  ARENA_ENTRY_PERIOD,
  createGame,
  createOpponentPilots,
  createRulePilot,
  type EngineInstance,
  type GameState,
  GLOBE_ROCKS,
  killPlayer,
  pointAround,
  resetIdCounter,
  ROCK_LARGE_SIZE,
  ROCK_SMALL_SIZE,
  ROUND_COUNTDOWN,
  type RockState,
  type ShipState,
  type SpatialPoint,
  spawnRock,
  startArena,
  startNextRound,
  unitPointToQuaternion,
} from '../../../src/index.js'

const ME = 'player-1'
const TICK = 16
const DEG = Math.PI / 180

let engine: EngineInstance
let state: GameState

const shipOf = (playerId: string) => {
  const ship = state.ships.get(state.players.get(playerId)?.shipId ?? '')
  if (ship === undefined) throw new Error(`${playerId} has no ship`)
  return ship
}

const angleBetween = (a: SpatialPoint, b: SpatialPoint) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))

const moveTo = (ship: ShipState, { x, y, z }: SpatialPoint) =>
  Object.assign(ship, { x, y, z, orientation: unitPointToQuaternion(x, y, z) })

/** An arena whose ships are all there, without rocks. */
const startCalm = (opponents: number) => {
  state.rockSupply = false
  startArena(state, ME, opponents, engine.rng)
  for (let ms = 0; ms <= ARENA_ENTRY_PERIOD + TICK; ms += TICK) {
    engine.tick({}, TICK, { verifyCollision: () => false })
  }
  expect(state.ships.size).toBe(opponents + 1)
}

const WORTH = [0.25, 0.5, 1] as const
const amountOf = (rocks: Iterable<RockState>) =>
  [...rocks].reduce((sum, { size }) => sum + WORTH[size], 0)

beforeEach(() => {
  resetIdCounter()
  engine = createGame({ seed: 'globe' })
  state = engine.state
})

describe('the rocks of the arena', () => {
  it('fill the globe from the start, as many as the setting says', () => {
    for (const rocks of [20, 32, 48]) {
      startArena(state, ME, 10, engine.rng, rocks)
      expect(amountOf(state.rocks.values())).toBeGreaterThanOrEqual(rocks)
      expect(amountOf(state.rocks.values())).toBeLessThan(rocks + 1)
      const north = [...state.rocks.values()].filter(({ y }) => y > 0).length
      expect(north / state.rocks.size).toBeGreaterThan(0.25)
      expect(north / state.rocks.size).toBeLessThan(0.75)
    }
  })

  it('leave room around the ship at the start', () => {
    for (let i = 0; i < 20; i++) {
      startArena(state, ME, 2, engine.rng, 48)
      for (const rock of state.rocks.values()) {
        expect(angleBetween(rock, shipOf(ME))).toBeGreaterThan(20 * DEG)
      }
    }
  })

  it('come in off screen', () => {
    startCalm(1)
    state.rockSupply = true
    // Far from both ships would be a better place, but that half of the globe is on the screen.
    const pole = { x: 0, y: -1, z: 0 }
    moveTo(shipOf(ME), pole)
    moveTo(shipOf('opponent-1'), pointAround(pole, 0, 0.5))
    const isRockOnScreen = ({ y }: SpatialPoint) => y > 0
    engine.tick({}, 0, { isRockOnScreen })
    expect(state.rocks.size).toBe(GLOBE_ROCKS)
    for (const rock of state.rocks.values()) expect(rock.y).toBeLessThan(0.01)
  })

  it('come in while nobody has a ship', () => {
    startCalm(1)
    state.rockSupply = true
    killPlayer(state, ME)
    killPlayer(state, 'opponent-1')
    engine.tick({}, TICK)
    expect(state.ships.size).toBe(0)
    expect(amountOf(state.rocks.values())).toBe(GLOBE_ROCKS)
  })

  it('never run out, and never add up, while the pilots shoot them', () => {
    startArena(state, ME, 10, engine.rng)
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
    engine.tick({}, TICK)
    expect(state.rocks.size).toBe(0)
  })
})

describe('for a person who is alone', () => {
  const MINUTE = 60_000
  /** What a minute brings with 20 at the start. */
  const MORE = 20 * ALONE_ROCK_GROWTH
  const amount = () => amountOf(state.rocks.values())
  /** Let time pass while nothing touches anything. */
  const pass = (ms: number, hooks = {}) => {
    for (let time = 0; time < ms; time += 100) {
      engine.tick({}, 100, { verifyCollision: () => false, ...hooks })
    }
  }
  const loseRound = () => {
    const player = state.players.get(ME)
    if (player === undefined) throw new Error('No player')
    player.lives = 0
    killPlayer(state, ME)
  }

  it('there are more and more, up to a limit', () => {
    startArena(state, ME, 0, engine.rng, 20)
    pass(2 * MINUTE)
    expect(amount()).toBeGreaterThan(20 + 2 * MORE - 1.1)
    expect(amount()).toBeLessThan(20 + 2 * MORE + 0.1)

    state.now += 60 * MINUTE
    pass(100)
    expect(amount()).toBe(ALONE_MOST_ROCKS)
  })

  it('there are as many as at the start with an opponent', () => {
    startArena(state, ME, 1, engine.rng, 20)
    state.now += 5 * MINUTE
    pass(100)
    expect(amount()).toBeLessThan(21)
  })

  it('no more come after a round, and the next one starts with as few as the first', () => {
    startArena(state, ME, 0, engine.rng, 20)
    const first = new Set(state.rocks.keys())
    pass(3 * MINUTE)
    loseRound()
    const full = amount()
    expect(full).toBeGreaterThan(20 + 3 * MORE - 1.1)
    pass(MINUTE / 2)
    expect(amount()).toBe(full)

    // What somebody looks at stays.
    const seen = [...state.rocks.values()].at(-1)
    startNextRound(state, ME, { x: 0, y: 1, z: 0 }, engine.rng)
    pass(100, { isRockOnScreen: (point: SpatialPoint) => point === seen })
    expect(amount()).toBeLessThan(21)
    expect(state.rocks.has(seen?.id ?? '')).toBe(true)
    // The others are those that were there first.
    const others = [...state.rocks.keys()].filter((id) => id !== seen?.id)
    expect(others.every((id) => first.has(id))).toBe(true)

    // The new round has a minute of its own before it is fuller again.
    pass(ROUND_COUNTDOWN + MINUTE)
    expect(amount()).toBeGreaterThan(20 + MORE - 1.1)
    expect(amount()).toBeLessThan(20 + MORE + 0.1)
  })
})
