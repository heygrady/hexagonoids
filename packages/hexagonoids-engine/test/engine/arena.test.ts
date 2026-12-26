import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  ARENA_ENTRY_PERIOD,
  ARENA_KILL_VALUE,
  ARENA_RETURN_PERIOD,
  createGame,
  destroyShip,
  type EngineHooks,
  type EngineInstance,
  fireBullet,
  type GameState,
  isOpponent,
  resetIdCounter,
  restartGame,
  ROCK_RANGE,
  SHIP_REGENERATION_GRACE_PERIOD,
  type ShipState,
  startArena,
  Vector3,
} from '../../src/index.js'

const ME = 'player-1'
const TICK = 16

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

const angleBetween = (a: ShipState, b: ShipState) =>
  Math.acos(a.x * b.x + a.y * b.y + a.z * b.z)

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

  it('brings opponents in from outside the range of the player, on their way in', () => {
    startArena(state, ME, 2, engine.rng)
    const me = shipOf(ME)
    const distances: number[] = []
    const speeds: number[] = []
    play(ARENA_ENTRY_PERIOD + TICK, {
      onPlayerRegenerated: (id) => {
        distances.push(angleBetween(shipOf(id), me))
        speeds.push(shipOf(id).angularVelocity.length())
      },
    })
    for (const distance of distances) {
      expect(distance).toBeGreaterThan(ROCK_RANGE - 0.01)
    }
    expect(Math.min(...speeds)).toBeGreaterThan(0)
    expect(angleBetween(shipOf('opponent-1'), me)).toBeLessThan(ROCK_RANGE)
  })

  it('keeps opponents off the screen when they come in', () => {
    const isRockOnScreen = vi.fn(() => false)
    startArena(state, ME, 2, engine.rng)
    play(ARENA_ENTRY_PERIOD + TICK, { isRockOnScreen })
    expect(isRockOnScreen).toHaveBeenCalled()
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
    restartGame(state, ME, engine.rng)

    expect(state.mode).toBe('single')
    expect([...state.players.keys()]).toEqual([ME])
    expect(state.ships.size).toBe(1)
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

  it('no shot scores once the player has lost the last ship', () => {
    const { me, foe } = startFight()
    const player = state.players.get(ME)
    if (player === undefined) throw new Error('No player')
    player.lives = 0
    moveOnto(shipOf('opponent-2'), me)
    engine.tick({}, 0)
    expect(state.endedAt).not.toBeNull()

    const onScoreChanged = vi.fn()
    shoot(me, foe)
    expect(state.bullets.size).toBe(1)
    play(200, { onScoreChanged })
    expect(state.players.get('opponent-1')?.alive).toBe(true)
    expect(player.score).toBe(0)
    expect(onScoreChanged).not.toHaveBeenCalled()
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

  it('ships pass through each other in a game without an arena', () => {
    const { me, foe } = startFight()
    state.mode = 'single'
    moveOnto(foe, me)
    engine.tick({}, 0)
    expect(state.ships.size).toBe(3)
  })

  it('an opponent comes back after a while, as often as it takes', () => {
    startFight()
    for (let times = 0; times < 5; times++) {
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
    }
    expect(state.endedAt).toBeNull()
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

  it('opponents wait while the player has no ship', () => {
    const { me, foe } = startFight()
    moveOnto(foe, me)
    engine.tick({}, 0)
    const player = state.players.get(ME)
    if (player === undefined) throw new Error('No player')
    player.lives = 0 // It does not come back.

    play(ARENA_RETURN_PERIOD * 2)
    expect(state.players.get('opponent-1')?.alive).toBe(false)
  })
})
