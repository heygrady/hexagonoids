import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  ARENA_COMPANY_RANGE,
  ARENA_ENTRY_PERIOD,
  ARENA_GUN_RANGE,
  ARENA_KILL_VALUE,
  ARENA_RETURN_PERIOD,
  angleOn,
  createGame,
  createOpponentPilots,
  createRulePilot,
  destroyShip,
  type EngineHooks,
  type EngineInstance,
  findRoom,
  fireBullet,
  type GameState,
  isOpponent,
  killPlayer,
  PLAYER_STARTING_LIVES,
  MAX_SPEED,
  pointAround,
  resetIdCounter,
  ROCK_LARGE_SIZE,
  SAFE_SPAWN_ROOM,
  SHIP_REGENERATION_GRACE_PERIOD,
  SMALL_WORLD_COMPANY_ANGLE,
  spawnRock,
  type ShipState,
  type SpatialPoint,
  startArena,
  unitPointToQuaternion,
  Vector3,
  worldOf,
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

/** Put a ship where another one is. */
const moveOnto = (ship: ShipState, other: ShipState) => {
  ship.orientation = other.orientation.clone()
  ship.x = other.x
  ship.y = other.y
  ship.z = other.z
}

beforeEach(() => {
  resetIdCounter()
  engine = createGame({ seed: 'arena' })
  state = engine.state
  state.rockSupply = false
})

describe('startArena', () => {
  it('starts with one ship, and the opponents come in one after another', () => {
    startArena(state, ME, 4, engine.rng)
    expect(state.mode).toBe('arena')
    expect(state.players.size).toBe(5)
    expect(state.ships.size).toBe(1)

    const cameAt: number[] = []
    const hooks = {
      onPlayerRegenerated: () => cameAt.push(state.now),
      verifyCollision: () => false,
    }
    play(ARENA_ENTRY_PERIOD + TICK, hooks)
    expect(cameAt).toHaveLength(4)
    expect(new Set(cameAt).size).toBe(4)
  })

  it('brings opponents in at rest, on my side of the globe, off screen and with room', () => {
    state.rockSupply = true
    startArena(state, ME, 10, engine.rng, 48)
    const me = shipOf(ME)
    const isRockOnScreen = (point: SpatialPoint) =>
      angleBetween(point, me) < 30 * DEG
    let came = 0
    play(ARENA_ENTRY_PERIOD + TICK, {
      isRockOnScreen,
      verifyCollision: () => false,
      onPlayerRegenerated: (id) => {
        came++
        const ship = shipOf(id)
        expect(ship.angularVelocity.length()).toBe(0)
        expect(angleBetween(ship, me)).toBeGreaterThan(30 * DEG)
        expect(angleBetween(ship, me)).toBeLessThan(ARENA_COMPANY_RANGE + 0.001)
        for (const rock of state.rocks.values()) {
          expect(angleBetween(ship, rock)).toBeGreaterThan(7.9 * DEG)
        }
      },
    })
    expect(came).toBe(10)
  })

  it('repeats from a seed', () => {
    const places = [1, 2].map(() => {
      resetIdCounter()
      engine = createGame({ seed: 'again' })
      state = engine.state
      startArena(state, ME, 3, engine.rng)
      play(8000)
      return [...state.ships.values()].map(({ x, y, z }) => [x, y, z])
    })
    expect(places[0]).toEqual(places[1])
  })

  it('leaves nothing behind for a game without opponents', () => {
    startArena(state, ME, 4, engine.rng)
    play(ARENA_ENTRY_PERIOD + TICK)
    startArena(state, ME, 0, engine.rng)

    expect([...state.players.keys()]).toEqual([ME])
    expect(state.ships.size).toBe(1)
  })
})

describe('a ship that comes in', () => {
  it('is safe for a moment, like that of a person', () => {
    startArena(state, ME, 1, engine.rng)
    let cameAt = 0
    play(ARENA_ENTRY_PERIOD + TICK, {
      onPlayerRegenerated: () => {
        cameAt = state.now
      },
    })
    expect(cameAt).toBeGreaterThan(0)
    const opponent = state.players.get('opponent-1')
    const crashAt = (time: number) => {
      play(time - state.now, { verifyCollision: () => false })
      spawnRock(state, shipOf('opponent-1'), ROCK_LARGE_SIZE, engine.rng)
      engine.tick({}, 0)
      state.rocks.clear()
    }
    crashAt(cameAt + SHIP_REGENERATION_GRACE_PERIOD / 2)
    expect(opponent?.alive).toBe(true)
    crashAt(cameAt + SHIP_REGENERATION_GRACE_PERIOD + TICK)
    expect(opponent?.alive).toBe(false)
  })
})

describe('near a person', () => {
  /** Puts an opponent so far from the person. */
  const meetAt = (distance: number) => {
    startArena(state, ME, 1, engine.rng)
    play(ARENA_ENTRY_PERIOD + TICK)
    const me = shipOf(ME)
    const foe = shipOf('opponent-1')
    me.angularVelocity = Vector3.Zero()
    const { x, y, z } = pointAround(me, 1, distance)
    foe.orientation = unitPointToQuaternion(x, y, z)
    Object.assign(foe, { x, y, z })
    foe.angularVelocity = Vector3.Zero()
  }

  it.each([
    ['an opponent far from every person', 'opponent-1', 0.02, true],
    ['an opponent near a person', 'opponent-1', -0.02, false],
    ['a person, wherever the others are', ME, 0.02, false],
  ])('%s shoots', (_, shooter, further, isFromAfar) => {
    const fire = { left: false, right: false, thrust: false, fire: true }
    meetAt(ARENA_GUN_RANGE + further)
    engine.tick({ [shooter]: fire }, TICK)
    expect([...state.bullets.values()]).toEqual([
      expect.objectContaining({ playerId: shooter, isFromAfar }),
    ])
  })
})

describe('fights', () => {
  /** A game that has gone on for a while, so that every ship can be hit. */
  const startFight = () => {
    startArena(state, ME, 2, engine.rng)
    play(ARENA_ENTRY_PERIOD + SHIP_REGENERATION_GRACE_PERIOD + TICK, {
      verifyCollision: () => false,
    })
    for (const ship of state.ships.values()) {
      ship.angularVelocity = Vector3.Zero()
    }
    return { me: shipOf(ME), foe: shipOf('opponent-1') }
  }

  /** Shoot at a ship that is right in front of the nose. */
  const shoot = (shooter: ShipState, target: ShipState) => {
    fireBullet(state, shooter, engine.rng)
    for (const bullet of state.bullets.values()) {
      moveOnto(target, shooter)
      target.x = bullet.x
      target.y = bullet.y
      target.z = bullet.z
    }
  }

  it('a shot from afar goes through a person, and hits an opponent', () => {
    const { me, foe } = startFight()
    const shootFromAfar = (target: ShipState) => {
      const bullet = fireBullet(state, shipOf('opponent-2'), engine.rng)
      if (bullet === null) throw new Error('The gun is not ready')
      bullet.isFromAfar = true
      bullet.orientation = target.orientation.clone()
      Object.assign(bullet, { x: target.x, y: target.y, z: target.z })
      engine.tick({}, 0)
    }
    shootFromAfar(me)
    expect(state.ships.has(me.id)).toBe(true)
    expect(state.bullets.size).toBe(1)

    state.bullets.clear()
    play(1000, { verifyCollision: () => false })
    shootFromAfar(foe)
    expect(state.ships.has(foe.id)).toBe(false)
    expect(state.players.get('opponent-2')?.score).toBe(ARENA_KILL_VALUE)
  })

  it('a shot destroys a ship and scores for the player who fired it', () => {
    const { me, foe } = startFight()
    const hooks = { onCollision: vi.fn(), onPlayerDied: vi.fn() }
    shoot(me, foe)
    engine.tick({}, 0, hooks)

    expect(hooks.onPlayerDied).toHaveBeenCalledExactlyOnceWith('opponent-1')
    expect(hooks.onCollision).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'bullet' }),
      { id: foe.id, type: 'ship' },
      'bullet-ship'
    )
    expect(state.players.get(ME)?.score).toBe(ARENA_KILL_VALUE)
    expect(state.bullets.size).toBe(0)
    expect(state.ships.has(me.id)).toBe(true)
  })

  it('a shot still scores when the ship that fired it is gone', () => {
    const { me, foe } = startFight()
    shoot(me, foe)
    destroyShip(state, me.id)
    engine.tick({}, 0)
    expect(state.players.get('opponent-1')?.alive).toBe(false)
    expect(state.players.get(ME)?.score).toBe(ARENA_KILL_VALUE)
  })

  it('two ships that touch are both lost, and nobody scores', () => {
    const { me, foe } = startFight()
    const onPlayerDied = vi.fn()
    moveOnto(foe, me)
    engine.tick({}, 0, { onPlayerDied })

    expect(onPlayerDied).toHaveBeenCalledTimes(2)
    expect(state.players.get(ME)?.score).toBe(0)
    expect(state.players.get('opponent-1')?.score).toBe(0)
  })

  it('a ship is not hit by its own shot, or right after it came back', () => {
    const { me, foe } = startFight()
    fireBullet(state, me, engine.rng)
    for (const bullet of state.bullets.values()) {
      bullet.x = me.x
      bullet.y = me.y
      bullet.z = me.z
    }
    const player = state.players.get(ME)
    engine.tick({}, 0)
    expect(player?.alive).toBe(true)

    if (player !== undefined) player.regeneratedAt = state.now
    moveOnto(foe, me)
    engine.tick({}, 0)
    expect(player?.alive).toBe(true)
  })

  it('nothing is lost when the drawn outlines do not touch', () => {
    const { me, foe } = startFight()
    moveOnto(foe, me)
    engine.tick({}, 0, { verifyCollision: () => false })
    expect(state.ships.size).toBe(3)
  })

  it('an opponent comes back after a while, as often as it takes', () => {
    startFight()
    for (let times = 0; times < PLAYER_STARTING_LIVES + 2; times++) {
      const opponent = state.players.get('opponent-1')
      if (opponent === undefined) throw new Error('No opponent')
      if (state.players.get('opponent-2')?.alive !== true) {
        throw new Error('Nobody to crash into')
      }
      moveOnto(shipOf('opponent-1'), shipOf('opponent-2'))
      engine.tick({}, 0)
      expect(opponent.alive).toBe(false)

      const hooks = { verifyCollision: () => false }
      play(ARENA_RETURN_PERIOD - TICK * 2, hooks)
      expect(opponent.alive).toBe(false)
      play(TICK * 4, hooks)
      expect(opponent.alive).toBe(true)
      expect(isOpponent(opponent)).toBe(true)
      play(SHIP_REGENERATION_GRACE_PERIOD, hooks)
    }
    expect(state.endedAt).toBeNull()
  })

  it('an opponent starts again with no points when its last ship is gone', () => {
    const { me } = startFight()
    const opponent = state.players.get('opponent-1')
    if (opponent === undefined) throw new Error('No opponent')
    const crash = () => {
      killPlayer(state, 'opponent-1')
      return [opponent.score, opponent.lives]
    }
    opponent.score = 500

    // As many ships as a person: the first, and one for each life.
    for (let left = PLAYER_STARTING_LIVES - 1; left >= 0; left--) {
      expect(crash()).toEqual([500, left])
      play(ARENA_RETURN_PERIOD + TICK, { verifyCollision: () => false })
      expect(opponent.alive).toBe(true)
    }
    expect(crash()).toEqual([0, PLAYER_STARTING_LIVES])
    play(ARENA_RETURN_PERIOD + TICK, { verifyCollision: () => false })
    expect(opponent.alive).toBe(true)
    expect(state.endedAt).toBeNull()
    expect(shipOf(ME)).toBe(me)
  })

  it('only the last ship of the player ends the game', () => {
    const { me, foe } = startFight()
    const onGameOver = vi.fn()
    const player = state.players.get(ME)
    if (player === undefined) throw new Error('No player')
    player.lives = 0
    moveOnto(foe, me)
    engine.tick({}, 0, { onGameOver })

    expect(onGameOver).toHaveBeenCalledExactlyOnceWith(ME)
    expect(state.endedAt).toBe(state.now)
  })

  it('opponents come back while the player has no ship', () => {
    const { me, foe } = startFight()
    moveOnto(foe, me)
    engine.tick({}, 0)
    const player = state.players.get(ME)
    if (player === undefined) throw new Error('No player')
    player.lives = 0 // It does not come back.

    play(ARENA_RETURN_PERIOD + TICK)
    expect(player.alive).toBe(false)
    expect(state.players.get('opponent-1')?.alive).toBe(true)
  })
})

it('moves nothing that lives, however far away it is', () => {
  state.rockSupply = true
  startArena(state, ME, 10, engine.rng)
  const pilots = createOpponentPilots(() => createRulePilot(engine.rng))
  const me = createRulePilot(engine.rng)
  // Nothing here is faster than two ships, one after the other.
  const most = (2 * MAX_SPEED * TICK) / 1000
  const all = () => [...state.ships.values(), ...state.rocks.values()]
  let farthest = 0
  let gone = 0
  for (let ms = 0; ms < 60_000; ms += TICK) {
    const before = new Map(all().map(({ id, x, y, z }) => [id, { x, y, z }]))
    engine.tick({ ...pilots(state), [ME]: me.fly(state, ME) }, TICK)
    for (const thing of all()) {
      const place = before.get(thing.id)
      if (place === undefined) continue
      farthest = Math.max(farthest, angleBetween(thing, place))
      before.delete(thing.id)
    }
    gone += before.size
  }
  expect(farthest).toBeGreaterThan(0)
  expect(farthest).toBeLessThan(most)
  expect(gone).toBeGreaterThan(0)
})

describe('small world spawning', () => {
  it.each(['ultima', 'pale'] as const)(
    'keeps opponents in the player hemisphere with safe clearance on %s',
    (id) => {
      const world = worldOf(id)
      const local = createGame({ seed: `small-${id}`, world })
      local.state.rockSupply = true
      startArena(local.state, ME, 10, local.rng, 42)
      const me = local.state.ships.get(
        local.state.players.get(ME)?.shipId ?? ''
      )
      if (me === undefined) throw new Error('No player ship')
      const safeAngle = angleOn(world, SAFE_SPAWN_ROOM)
      const angles: number[] = []
      for (let ms = 0; ms < ARENA_ENTRY_PERIOD + TICK; ms += TICK) {
        local.tick({}, TICK, {
          verifyCollision: () => false,
          onPlayerRegenerated: (playerId) => {
            const ship = local.state.ships.get(
              local.state.players.get(playerId)?.shipId ?? ''
            )
            if (ship === undefined) throw new Error('No opponent ship')
            const dist = angleBetween(ship, me)
            angles.push(dist)
            expect(dist).toBeGreaterThan(safeAngle - 0.01)
            expect(dist).toBeLessThan(SMALL_WORLD_COMPANY_ANGLE + 0.01)
          },
        })
      }
      expect(angles).toHaveLength(10)
    }
  )

  it.each(['ultima', 'pale'] as const)(
    'does not banish spawned rocks to the antipode on %s while keeping safe clearance',
    (id) => {
      const world = worldOf(id)
      const local = createGame({ seed: `rocks-${id}`, world })
      local.state.rockSupply = false
      startArena(local.state, ME, 0, local.rng, 0)
      const me = local.state.ships.get(
        local.state.players.get(ME)?.shipId ?? ''
      )
      if (me === undefined) throw new Error('No player ship')
      const safeAngle = angleOn(world, SAFE_SPAWN_ROOM)
      const angles = Array.from({ length: 120 }, () =>
        angleBetween(findRoom(local.state, local.rng, {}), me)
      )
      for (const dist of angles) {
        expect(dist).toBeGreaterThan(safeAngle - 0.01)
      }
      const mean = angles.reduce((sum, a) => sum + a, 0) / angles.length
      // With antipode bias (12 tries maximizing distance), mean is ~148° (~2.58 rad).
      expect(mean).toBeLessThan((115 * Math.PI) / 180)
    }
  )
})
