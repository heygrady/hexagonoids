import { describe, expect, it } from 'vite-plus/test'
import {
  ARENA_LEFTOVER,
  ARENA_ROCKS,
  createGame,
  type EngineInstance,
  headingTowardPoint,
  type PlayerInputs,
  pointAround,
  returnLostRocks,
  ROCK_AIM_SPREAD,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_RANGE,
  ROCK_SMALL_SIZE,
  type ShipState,
  type SpatialPoint,
  spawnRock,
  spawnWave,
  startArena,
  startPlayer,
  unitPointToQuaternion,
  Vector3,
  WAVE_LEFTOVER_ROCKS,
  waveSize,
} from '../../../src/index.js'

const DEGREES = 180 / Math.PI
const RANGE = ROCK_RANGE * DEGREES
const STEP = 1000 / 30
const IDLE = { left: false, right: false, thrust: false, fire: false }

/** The angle between two places on the globe, in degrees. */
const angle = (a: SpatialPoint, b: SpatialPoint) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) * DEGREES

const start = (seed: string, ...others: string[]) => {
  const game = createGame({ seed })
  for (const id of ['p1', ...others]) startPlayer(game.state, id, game.rng)
  return game
}

const shipOf = ({ state }: EngineInstance, id = 'p1') => {
  const ship = [...state.ships.values()].find((s) => s.playerId === id)
  if (ship === undefined) throw new Error(`no ship for ${id}`)
  return ship
}

/** Put a ship somewhere else on the globe. */
const put = (ship: ShipState, { x, y, z }: SpatialPoint) => {
  Object.assign(ship, { x, y, z, orientation: unitPointToQuaternion(x, y, z) })
}

const opposite = ({ x, y, z }: SpatialPoint) => ({ x: -x, y: -y, z: -z })

const waveOf = ({ state }: EngineInstance, id = 'p1') =>
  state.players.get(id)?.wave ?? 0

/** Nobody can crash, so that a test can go on for as long as it needs. */
const keepSafe = ({ state }: EngineInstance) => {
  for (const player of state.players.values()) player.regeneratedAt = state.now
}

const fly = (
  game: EngineInstance,
  seconds: number,
  inputs: PlayerInputs = {},
  afterStep?: () => void
) => {
  for (let i = 0; i < (seconds * 1000) / STEP; i++) {
    keepSafe(game)
    game.tick(inputs, STEP)
    afterStep?.()
  }
}

describe('waves', () => {
  it('bring one more large rock each time, up to a limit', () => {
    const sizes = [1, 2, 3, 9, 10, 11, 50].map(waveSize)
    expect(sizes).toEqual([3, 4, 5, 11, 12, 12, 12])
  })

  it('start with the first tick, at the edge of the range, and head for the ship', () => {
    for (let i = 0; i < 50; i++) {
      const game = start(`first-${i}`)
      game.tick({}, STEP)
      const ship = shipOf(game)
      expect(waveOf(game)).toBe(1)
      expect(game.state.rocks.size).toBe(waveSize(1))
      for (const rock of game.state.rocks.values()) {
        expect(rock.size).toBe(ROCK_LARGE_SIZE)
        expect(angle(rock, ship)).toBeCloseTo(RANGE, 5)
        const place = new Vector3(rock.x, rock.y, rock.z)
        const travel = Vector3.Cross(rock.angularVelocity, place).normalize()
        const toShip = new Vector3(ship.x, ship.y, ship.z)
        const ahead = toShip.subtract(place.scale(Vector3.Dot(toShip, place)))
        const aim = Vector3.Dot(travel, ahead.normalize())
        expect(aim).toBeGreaterThanOrEqual(Math.cos(ROCK_AIM_SPREAD) - 1e-9)
      }
    }
  })

  it('come when only the leftovers are around the ship, and not before', () => {
    const game = start('next')
    game.tick({}, STEP)
    const leave = (count: number) => {
      const ids = [...game.state.rocks.keys()].slice(count)
      for (const id of ids) game.state.rocks.delete(id)
    }
    leave(WAVE_LEFTOVER_ROCKS + 1)
    game.tick({}, STEP)
    expect(waveOf(game)).toBe(1)

    leave(WAVE_LEFTOVER_ROCKS)
    game.tick({}, STEP)
    expect(waveOf(game)).toBe(2)
    expect(game.state.rocks.size).toBe(WAVE_LEFTOVER_ROCKS + waveSize(2))
  })

  it('do not come while there is no ship, or when the game has no supply', () => {
    const dead = start('dead')
    dead.state.ships.clear()
    dead.tick({}, STEP)
    expect(dead.state.rocks.size).toBe(0)

    const exercise = start('exercise')
    exercise.state.rockSupply = false
    exercise.tick({}, STEP)
    expect(exercise.state.rocks.size).toBe(0)
  })
})

describe('a rock that drifts away', () => {
  it('comes back, the same size and as fast', () => {
    const game = start('away')
    const { state, rng } = game
    const ship = shipOf(game)
    const speeds = new Map<string, number>()
    for (const size of [0, 1, 2, 2] as const) {
      const rock = spawnRock(state, ship, size, rng)
      speeds.set(rock.id, rock.angularVelocity.length())
    }
    let returns = 0
    let last = new Map<string, SpatialPoint>()
    fly(game, 120, {}, () => {
      expect(state.rocks.size).toBe(4)
      const now = new Map<string, SpatialPoint>()
      for (const rock of state.rocks.values()) {
        const { id, x, y, z } = rock
        now.set(id, { x, y, z })
        expect(angle(rock, ship)).toBeLessThan(RANGE + 1)
        expect(rock.angularVelocity.length()).toBeCloseTo(
          speeds.get(id) ?? 0,
          9
        )
        const before = last.get(id)
        if (before !== undefined && angle(before, rock) > 5) {
          returns++
          expect(angle(before, ship)).toBeGreaterThan(RANGE - 1)
        }
      }
      last = now
    })
    expect(returns).toBeGreaterThan(15)
  })

  it('is never far from a ship that flies on at top speed', () => {
    const game = start('straight-on')
    let least = Number.POSITIVE_INFINITY
    fly(game, 60, { p1: { ...IDLE, thrust: true } }, () => {
      const ship = shipOf(game)
      const rocks = [...game.state.rocks.values()]
      const near = rocks.filter((rock) => angle(rock, ship) < RANGE + 1)
      least = Math.min(least, near.length)
    })
    expect(least).toBeGreaterThan(WAVE_LEFTOVER_ROCKS)
  })

  it('follows a ship that starts again somewhere else', () => {
    const game = start('elsewhere')
    fly(game, 5)
    const ship = shipOf(game)
    put(ship, opposite(ship))
    game.tick({}, STEP)
    for (const rock of game.state.rocks.values()) {
      expect(angle(rock, ship)).toBeLessThan(RANGE + 0.1)
    }
  })

  it('goes to the ship with the fewest rocks', () => {
    const game = start('fewest', 'p2')
    const { state, rng } = game
    const full = shipOf(game, 'p1')
    const empty = shipOf(game, 'p2')
    put(empty, opposite(full))
    for (let i = 0; i < 6; i++) spawnRock(state, full, ROCK_SMALL_SIZE, rng)
    // A rock 60 degrees from the full ship, on its way further from it.
    const from = new Vector3(full.x, full.y, full.z)
    const side = Vector3.Cross(from, Vector3.Up()).normalize()
    const place = from.scale(0.5).addInPlace(side.scale(Math.sqrt(0.75)))
    const lost = spawnRock(state, place, ROCK_LARGE_SIZE, rng)
    lost.angularVelocity = Vector3.Cross(from, place).scaleInPlace(0.1)

    const counts = returnLostRocks(state, [full, empty], rng)
    expect(angle(lost, empty)).toBeCloseTo(RANGE, 5)
    expect(counts).toEqual([6, 1])
  })
})

describe('what the player sees', () => {
  it('no rock comes into view or leaves it by itself', () => {
    let jumps = 0
    for (let i = 0; i < 20; i++) {
      const game = start(`seen-${i}`)
      // A camera that trails behind: it shows 25 degrees around a point 12 degrees from the ship.
      const isRockOnScreen = (point: SpatialPoint) => {
        const ship = shipOf(game)
        const behind = new Vector3(0, Math.cos(0.2), -Math.sin(0.2))
        const eye = behind.applyRotationQuaternion(ship.orientation)
        return angle(point, eye) < 25
      }
      let last = new Map<string, SpatialPoint & { seen: boolean }>()
      const inputs = { p1: { ...IDLE, thrust: true, left: i % 2 === 0 } }
      for (let tick = 0; tick < 900; tick++) {
        keepSafe(game)
        game.tick(inputs, STEP, { isRockOnScreen })
        const now: typeof last = new Map()
        for (const { id, x, y, z } of game.state.rocks.values()) {
          const place = { x, y, z, seen: isRockOnScreen({ x, y, z }) }
          const before = last.get(id)
          now.set(id, place)
          if (before !== undefined && angle(before, place) < 5) continue
          if (before !== undefined) jumps++
          expect(place.seen).toBe(false)
        }
        last = now
      }
    }
    expect(jumps).toBeGreaterThan(50)
  })

  it('does not change the rules: nothing on screen is the same as no screen', () => {
    const play = (hooks?: Parameters<EngineInstance['tick']>[2]) => {
      const game = start('same-rules')
      const fire = { p1: { ...IDLE, fire: true, right: true, thrust: true } }
      for (let i = 0; i < 1800; i++) {
        keepSafe(game)
        game.tick(fire, STEP, hooks)
      }
      return [...game.state.rocks.values()].map(({ x, y, z }) => [x, y, z])
    }
    const without = play()
    expect(without.length).toBeGreaterThan(WAVE_LEFTOVER_ROCKS)
    expect(play({ isRockOnScreen: () => false })).toEqual(without)
  })

  it('stays where it is while the player sees it', () => {
    const { state, rng, ...game } = start('still-there')
    const ship = shipOf({ state, rng, ...game })
    const place = pointAround(ship, 1, ROCK_RANGE * 1.2)
    const away = headingTowardPoint(place, ship) + Math.PI
    const rock = spawnRock(state, place, ROCK_LARGE_SIZE, rng, away)
    returnLostRocks(state, [ship], rng, () => true)
    expect(angle(rock, place)).toBeCloseTo(0, 5)
    returnLostRocks(state, [ship], rng, () => false)
    expect(angle(rock, ship)).toBeCloseTo(RANGE, 5)
  })

  it('lets rocks in when there is no place out of sight', () => {
    const { state, rng, ...game } = start('all-seeing')
    const ship = shipOf({ state, rng, ...game })
    spawnWave(state, ship, 3, rng, () => true)
    expect(state.rocks.size).toBe(3)
  })
})

describe('several ships', () => {
  const ids = ['p1', 'p2', 'p3', 'p4', 'p5']

  it('each have their own waves', () => {
    const game = start('own', ...ids.slice(1))
    game.tick({}, STEP)
    for (const id of ids) {
      const ship = shipOf(game, id)
      const rocks = [...game.state.rocks.values()]
      const near = rocks.filter((rock) => angle(rock, ship) < RANGE + 0.1)
      expect(near.length).toBeGreaterThan(WAVE_LEFTOVER_ROCKS)
    }
    expect(game.state.rocks.size).toBeLessThanOrEqual(5 * waveSize(1))
  })

  it('share the rocks when they are together', () => {
    for (let i = 0; i < 50; i++) {
      const game = start(`together-${i}`, ...ids.slice(1))
      for (const id of ids) put(shipOf(game, id), { x: 0, y: 0.6, z: 0.8 })
      game.tick({}, STEP)
      expect(game.state.rocks.size).toBe(waveSize(1))
    }
  })

  it('get no wave while the world holds one for each of them', () => {
    const game = start('enough', 'p2')
    const { state, rng } = game
    const full = shipOf(game, 'p1')
    put(shipOf(game, 'p2'), opposite(full))
    const enough = 2 * waveSize(1)
    for (let i = 0; i <= enough; i++) spawnRock(state, full, 0, rng)
    keepSafe(game)
    game.tick({}, STEP)
    expect(waveOf(game, 'p2')).toBe(0)

    for (const id of [...state.rocks.keys()].slice(enough)) {
      state.rocks.delete(id)
    }
    keepSafe(game)
    game.tick({}, STEP)
    expect(waveOf(game, 'p2')).toBe(1)
    expect(waveOf(game, 'p1')).toBe(0)
  })

  it('do not pile up rocks when they fly about and shoot for ten minutes', () => {
    const game = start('crowd', ...ids.slice(1))
    let most = 0
    const inputs: PlayerInputs = {}
    for (let i = 0; i < 10 * 60 * 30; i++) {
      if (i % 12 === 0) {
        for (const id of ids) {
          const press = (chance: number) => game.rng.gen() < chance
          inputs[id] = {
            left: press(0.3),
            right: press(0.3),
            thrust: press(0.5),
            fire: press(0.7),
          }
        }
      }
      keepSafe(game)
      game.tick(inputs, STEP)
      most = Math.max(most, game.state.rocks.size)
    }
    expect(most).toBeLessThan(80)
  })
})

describe('the arena', () => {
  const WORTH = [0.25, 0.5, 1]
  const arenaOf = (seed: string, ...others: string[]) => {
    const game = createGame({ seed, mode: 'arena' })
    for (const id of ['p1', ...others]) startPlayer(game.state, id, game.rng)
    return game
  }
  /** What the rocks in range of a ship count for, in large rocks. */
  const around = (game: EngineInstance, id = 'p1') => {
    const ship = shipOf(game, id)
    let sum = 0
    for (const rock of game.state.rocks.values()) {
      if (angle(rock, ship) < RANGE + 0.1) sum += WORTH[rock.size] ?? 0
    }
    return sum
  }

  /** What is left when the next wave comes in. */
  const LEFTOVER = ARENA_ROCKS * ARENA_LEFTOVER

  it('brings a wave to a person, and none to an opponent', () => {
    const game = createGame({ seed: 'waves' })
    startArena(game.state, 'p1', 2, game.rng)
    for (let i = 0; i < 30; i++) {
      keepSafe(game)
      game.tick({}, STEP)
    }
    expect(game.state.rocks.size).toBe(ARENA_ROCKS)
    expect(waveOf(game, 'p1')).toBe(1)
    expect(waveOf(game, 'opponent-1')).toBe(0)
  })

  it('has waves of the size that the game was started with', () => {
    const game = createGame({ seed: 'size' })
    const { state, rng, tick } = game
    startArena(state, 'p1', 2, rng, 5)
    const sizes: number[] = []
    for (let i = 0; i < 7; i++) {
      state.rocks.clear()
      tick({}, STEP)
      sizes.push(state.rocks.size)
    }
    expect(sizes).toEqual([5, 6, 7, 8, 9, 9, 9])
  })

  it('brings the next wave when little is left, however many pieces that is', () => {
    const game = arenaOf('pieces')
    const { state, rng } = game
    const ship = shipOf(game)
    const pieces = 4 * LEFTOVER + 1
    for (let i = 0; i < pieces; i++) {
      spawnRock(state, ship, ROCK_SMALL_SIZE, rng)
    }
    keepSafe(game)
    game.tick({}, STEP)
    expect(state.rocks.size).toBe(pieces)

    for (const id of [...state.rocks.keys()].slice(0, 1)) state.rocks.delete(id)
    keepSafe(game)
    game.tick({}, STEP)
    expect(state.rocks.size).toBe(pieces - 1 + ARENA_ROCKS)
  })

  it('waits for the person to come back', () => {
    const game = createGame({ seed: 'wait' })
    const { state, rng, tick } = game
    startArena(state, 'p1', 2, rng)
    state.ships.delete(shipOf(game).id)
    Object.assign(state.players.get('p1') ?? {}, { shipId: null, lives: 0 })
    tick({}, STEP)
    expect(state.rocks.size).toBe(0)
  })

  it.each([ROCK_MEDIUM_SIZE, ROCK_LARGE_SIZE] as const)(
    'brings back a rock of size %i that drifted away',
    (size) => {
      const game = arenaOf('back')
      const { state, rng } = game
      const far = spawnRock(state, opposite(shipOf(game)), size, rng)
      const speed = far.angularVelocity.length()
      keepSafe(game)
      game.tick({}, STEP)
      expect(state.rocks.has(far.id)).toBe(true)
      expect(angle(far, shipOf(game))).toBeCloseTo(RANGE, 0)
      expect(far.angularVelocity.length()).toBeCloseTo(speed)
    }
  )

  it('does not bring back a small piece that drifted away', () => {
    const game = arenaOf('gone')
    const { state, rng } = game
    const far = spawnRock(state, opposite(shipOf(game)), ROCK_SMALL_SIZE, rng)
    keepSafe(game)
    game.tick({}, STEP)
    expect(state.rocks.has(far.id)).toBe(false)
  })

  it('keeps new rocks for a while, also when ships fly away from them', () => {
    const game = arenaOf('steady', 'p2', 'p3', 'p4')
    const { state } = game
    const keys = { left: false, right: false, thrust: true, fire: false }
    const inputs = { p1: keys, p2: keys, p3: keys, p4: keys }
    for (const [i, ship] of [...state.ships.values()].entries()) ship.yaw = i
    const known = new Set<string>()
    let newest: string[] = []
    let gone = 0
    for (let i = 0; i < 20 * 30; i++) {
      keepSafe(game)
      game.tick(inputs, STEP)
      gone += newest.filter((id) => !state.rocks.has(id)).length
      newest = [...state.rocks.keys()].filter((id) => !known.has(id))
      for (const id of newest) known.add(id)
    }
    expect(known.size).toBeGreaterThan(40)
    expect(gone / known.size).toBeLessThan(0.05)
  })

  it('keeps a rock that the player sees', () => {
    const game = createGame({ seed: 'seen', mode: 'arena' })
    startPlayer(game.state, 'p1', game.rng)
    const { state, rng } = game
    const far = spawnRock(state, opposite(shipOf(game)), ROCK_SMALL_SIZE, rng)
    keepSafe(game)
    game.tick({}, STEP, { isRockOnScreen: (rock) => angle(rock, far) < 1 })
    expect(state.rocks.has(far.id)).toBe(true)
  })

  it('goes from busy to calm and back, however long the game lasts', () => {
    const game = createGame({ seed: 'long' })
    const { rng, state } = game
    startArena(state, 'p1', 3, rng)
    const players = [...state.players.keys()]
    const inputs: PlayerInputs = {}
    for (let minute = 0; minute < 6; minute++) {
      const amounts: number[] = []
      const wave = waveOf(game)
      for (let i = 0; i < 60 * 30; i++) {
        if (i % 12 === 0) {
          for (const id of players) {
            const press = (chance: number) => rng.gen() < chance
            const keys = { left: press(0.3), right: press(0.3) }
            inputs[id] = { ...keys, thrust: press(0.5), fire: press(0.7) }
          }
        }
        keepSafe(game)
        game.tick(inputs, STEP)
        if (i % 30 === 0) amounts.push(around(game))
        expect(state.rocks.size).toBeLessThan(80)
      }
      expect(waveOf(game)).toBeGreaterThan(wave)
      expect(Math.min(...amounts)).toBeLessThan(ARENA_ROCKS * 0.6)
      expect(Math.max(...amounts)).toBeGreaterThan(ARENA_ROCKS)
    }
  })
})
