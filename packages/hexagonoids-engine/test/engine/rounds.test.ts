import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  ARENA_RETURN_PERIOD,
  ARENA_ROUNDS,
  createGame,
  type EngineInstance,
  findFreePlace,
  fireBullet,
  type GameState,
  hasNextRound,
  killPlayer,
  PLAYER_STARTING_LIVES,
  type PlayerState,
  pointAround,
  pointsOf,
  RADIUS,
  resetIdCounter,
  ROCK_LARGE_RADIUS,
  ROCK_LARGE_SIZE,
  ROUND_COUNTDOWN,
  scorePlayer,
  SHIP_REGENERATION_GRACE_PERIOD,
  type ShipState,
  spawnRock,
  type SpatialPoint,
  startArena,
  startNextGame,
  startNextRound,
  startWithCountdown,
  winnerOf,
} from '../../src/index.js'

const ME = 'player-1'
const TICK = 16
const TOP = { x: 0, y: 1, z: 0 }

let engine: EngineInstance
let state: GameState

const playerOf = (id: string): PlayerState => {
  const player = state.players.get(id)
  if (player === undefined) throw new Error(`No ${id}`)
  return player
}
const shipOf = (id: string): ShipState => {
  const ship = state.ships.get(playerOf(id).shipId ?? '')
  if (ship === undefined) throw new Error(`${id} has no ship`)
  return ship
}
const angle = (a: SpatialPoint, b: SpatialPoint) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))

/** Lets time pass in which nothing touches anything. */
const pass = (milliseconds: number) => {
  for (let ms = 0; ms < milliseconds; ms += TICK) {
    engine.tick({}, TICK, { verifyCollision: () => false })
  }
}
/** The player loses the last ship, with so many points for everybody. */
const loseRound = (...scores: number[]) => {
  for (const [i, player] of [...state.players.values()].entries()) {
    player.score = scores[i] ?? 0
    player.roundPoints = player.score
  }
  playerOf(ME).lives = 0
  killPlayer(state, ME)
}
const goOn = () => startNextRound(state, ME, TOP, engine.rng)

beforeEach(() => {
  resetIdCounter()
  engine = createGame({ seed: 'rounds' })
  state = engine.state
  startArena(state, ME, 2, engine.rng)
  pass(8000)
  state.rockSupply = false
  state.rocks.clear()
  // None of them has just come back.
  for (const player of state.players.values()) player.regeneratedAt = null
})

it('goes on without the person: opponents come back, and rocks come in', () => {
  state.rockSupply = true
  loseRound(0, 0, 0)
  killPlayer(state, 'opponent-1')
  killPlayer(state, 'opponent-2')
  pass(ARENA_RETURN_PERIOD + 100)
  expect(playerOf('opponent-1').alive).toBe(true)
  expect(playerOf('opponent-2').alive).toBe(true)
  expect(playerOf(ME).alive).toBe(false)
  expect(state.rocks.size).toBeGreaterThan(0)

  // The next round changes nothing about them.
  const before = [...state.rocks.keys(), shipOf('opponent-1').id]
  goOn()
  pass(ROUND_COUNTDOWN + 100)
  expect(state.endedAt).toBeNull()
  expect([...state.rocks.keys(), shipOf('opponent-1').id]).toEqual(before)
})

describe('the end of a round', () => {
  it('comes with the last ship of the person, and keeps the points of that moment', () => {
    playerOf('opponent-1').lives = 0
    killPlayer(state, 'opponent-1')
    killPlayer(state, ME)
    expect(state.endedAt).toBeNull()
    expect(state.rounds).toEqual([])

    loseRound(300, 1200, 50)
    expect(state.endedAt).toBe(state.now)
    expect(state.rounds).toEqual([
      [
        { playerId: ME, score: 300, made: 300 },
        { playerId: 'opponent-1', score: 1200, made: 1200 },
        { playerId: 'opponent-2', score: 50, made: 50 },
      ],
    ])
  })

  it('comes for a person who is alone as well', () => {
    startArena(state, ME, 0, engine.rng)
    loseRound(300)
    expect(state.endedAt).toBe(state.now)
    expect(state.rounds).toEqual([[{ playerId: ME, score: 300, made: 300 }]])
    expect(hasNextRound(state)).toBe(true)
    expect(pointsOf(state, ME)).toBe(300)
  })

  it('does not stop the world, but points and lives stay as they are', () => {
    loseRound(300, 1200, 50)
    const shooter = shipOf('opponent-1')
    const target = shipOf('opponent-2')
    fireBullet(state, shooter, engine.rng)
    for (const { x, y, z, orientation } of state.bullets.values()) {
      Object.assign(target, { x, y, z, orientation: orientation.clone() })
    }
    const onScoreChanged = vi.fn()
    engine.tick({}, 0, { onScoreChanged })
    expect(playerOf('opponent-2').alive).toBe(false)
    expect(onScoreChanged).not.toHaveBeenCalled()

    playerOf('opponent-1').lives = 0
    killPlayer(state, 'opponent-1')
    expect(playerOf('opponent-1')).toMatchObject({ score: 1200, lives: 0 })
    expect(playerOf('opponent-2')).toMatchObject({
      score: 50,
      lives: PLAYER_STARTING_LIVES,
    })
  })

  it('belongs to whoever has the most points, and to the person if two have as many', () => {
    const round = (...scores: number[]) =>
      scores.map((score, i) => ({ playerId: String(i), score, made: score }))
    expect(winnerOf(round(10, 30, 20))?.playerId).toBe('1')
    expect(winnerOf(round(30, 30, 20))?.playerId).toBe('0')
    expect(winnerOf(round(0, 0))?.playerId).toBe('0')
    expect(winnerOf(round(10, 20, 20))?.playerId).toBe('1')
  })
})

describe('the next round', () => {
  it('starts with no points and all lives for the person, in the same world', () => {
    playerOf('opponent-1').lives = 1
    loseRound(300, 1200, 50)
    pass(2000)
    const rock = spawnRock(state, shipOf('opponent-1'), 2, engine.rng)
    const others = [shipOf('opponent-1'), shipOf('opponent-2')]
    goOn()
    expect(playerOf(ME)).toMatchObject({
      score: 0,
      lives: PLAYER_STARTING_LIVES,
    })
    expect(playerOf('opponent-1')).toMatchObject({ score: 1200, lives: 1 })
    expect(playerOf('opponent-2')).toMatchObject({
      score: 50,
      lives: PLAYER_STARTING_LIVES,
    })
    for (const { roundPoints } of state.players.values()) {
      expect(roundPoints).toBe(0)
    }
    expect([shipOf('opponent-1'), shipOf('opponent-2')]).toEqual(others)
    expect(state.rocks.get(rock.id)).toBe(rock)
    expect(angle(shipOf(ME), TOP)).toBeCloseTo(0)
  })

  it('takes the points of an opponent with its fourth lost ship, but not what it has made in the round', () => {
    const pilot = playerOf('opponent-1')
    const lose = () => {
      killPlayer(state, pilot.id)
      pass(ARENA_RETURN_PERIOD + 100)
    }
    scorePlayer(state, pilot.id, 500)
    lose()
    lose()
    loseRound(300, 500, 0)
    goOn()
    pass(ROUND_COUNTDOWN + TICK)
    scorePlayer(state, pilot.id, 200)
    expect(pilot).toMatchObject({ score: 700, roundPoints: 200 })
    lose()
    expect(pilot).toMatchObject({ score: 700, roundPoints: 200, lives: 0 })
    lose()
    expect(pilot).toMatchObject({
      score: 0,
      roundPoints: 200,
      lives: PLAYER_STARTING_LIVES,
    })
    scorePlayer(state, pilot.id, 50)
    killPlayer(state, ME)
    playerOf(ME).lives = 0
    pass(TICK)
    expect(pilot).toMatchObject({ score: 50, roundPoints: 250 })
  })

  it('counts down first: the ship takes no keys, nothing hits it, and nobody scores', () => {
    loseRound(300, 1200, 50)
    goOn()
    const me = shipOf(ME)
    const keys = { left: true, right: false, thrust: true, fire: true }
    const crash = () => {
      spawnRock(state, me, ROCK_LARGE_SIZE, engine.rng)
      engine.tick({}, 0)
      state.rocks.clear()
    }
    const begins = state.now + ROUND_COUNTDOWN
    while (state.now + TICK < begins) {
      engine.tick({ [ME]: keys }, TICK)
      expect(state.endedAt).not.toBeNull()
    }
    crash()
    expect(playerOf(ME).alive).toBe(true)
    expect(me.angularVelocity.length()).toBe(0)
    expect(me.yaw).toBe(0)
    expect([...state.bullets.values()].map((b) => b.playerId)).not.toContain(ME)

    // Now it flies, and is safe for as long as any new ship.
    engine.tick({ [ME]: keys }, TICK)
    engine.tick({ [ME]: keys }, TICK)
    expect(state.endedAt).toBeNull()
    expect(state.nextRoundAt).toBeNull()
    expect(me.angularVelocity.length()).toBeGreaterThan(0)
    crash()
    expect(playerOf(ME).alive).toBe(true)
    pass(SHIP_REGENERATION_GRACE_PERIOD)
    crash()
    expect(playerOf(ME).alive).toBe(false)
  })

  it('comes twice, and the points of all three count together', () => {
    const totals: number[] = []
    for (let round = 1; round <= ARENA_ROUNDS; round++) {
      loseRound(round * 100, 1)
      expect(state.rounds).toHaveLength(round)
      totals.push(pointsOf(state, ME))
      expect(hasNextRound(state)).toBe(round < ARENA_ROUNDS)
      goOn()
      expect(pointsOf(state, ME)).toBe(totals.at(-1))
      pass(ROUND_COUNTDOWN + TICK)
    }
    expect(totals).toEqual([100, 300, 600])
    expect(state.rounds).toHaveLength(ARENA_ROUNDS)
    expect(state.endedAt).not.toBeNull()
    expect(playerOf(ME).alive).toBe(false)
  })

  it('counts the points of the round that is on, too', () => {
    loseRound(100, 1)
    goOn()
    pass(ROUND_COUNTDOWN + TICK)
    playerOf(ME).score = 40
    expect(pointsOf(state, ME)).toBe(140)
  })

  it('does not come while a round is on, and leaves nothing for a new game', () => {
    const { shipId } = playerOf(ME)
    goOn()
    expect(playerOf(ME).shipId).toBe(shipId)
    expect(state.nextRoundAt).toBeNull()

    loseRound(100, 1)
    goOn()
    startArena(state, ME, 2, engine.rng)
    expect(state).toMatchObject({
      rounds: [],
      endedAt: null,
      nextRoundAt: null,
    })
    loseRound(100, 1)
    goOn()
    engine.reseed('again', ME)
    expect(state).toMatchObject({
      rounds: [],
      endedAt: null,
      nextRoundAt: null,
    })
  })
})

describe('a game with a countdown', () => {
  it('can begin with one: nobody plays before the first round', () => {
    startArena(state, ME, 2, engine.rng)
    startWithCountdown(state, ME)
    const me = shipOf(ME)
    const thrust = { left: false, right: false, thrust: true, fire: false }
    engine.tick({ [ME]: thrust }, TICK)
    expect(me.angularVelocity.length()).toBe(0)
    expect(state.rounds).toEqual([])
    pass(ROUND_COUNTDOWN)
    expect(state).toMatchObject({ endedAt: null, nextRoundAt: null })
    engine.tick({ [ME]: thrust }, TICK)
    expect(me.angularVelocity.length()).toBeGreaterThan(0)
  })

  it('can follow the last round, in the same world', () => {
    for (let round = 1; round <= ARENA_ROUNDS; round++) {
      loseRound(100, 1)
      goOn()
      pass(ROUND_COUNTDOWN + TICK)
    }
    const others = shipOf('opponent-1')
    playerOf('opponent-1').lives = 1
    startNextGame(state, ME, TOP, engine.rng)
    expect(state.rounds).toEqual([])
    expect(pointsOf(state, ME)).toBe(0)
    expect(shipOf('opponent-1')).toBe(others)
    expect(playerOf('opponent-1')).toMatchObject({
      score: 0,
      lives: PLAYER_STARTING_LIVES,
    })
    pass(ROUND_COUNTDOWN + TICK)
    expect(state.endedAt).toBeNull()

    // In the middle of a round it does nothing.
    playerOf(ME).score = 70
    startNextGame(state, ME, TOP, engine.rng)
    expect(pointsOf(state, ME)).toBe(70)
  })
})

describe('findFreePlace', () => {
  const DEGREE = Math.PI / 180
  const SOON = ROUND_COUNTDOWN + 1000

  beforeEach(() => state.ships.clear())

  it('is the middle when nothing is near', () => {
    expect(findFreePlace(state, TOP, SOON)).toEqual(TOP)
  })

  it('is away from what is there now, and from what is coming', () => {
    spawnRock(state, TOP, ROCK_LARGE_SIZE, engine.rng)
    const away = findFreePlace(state, TOP, 0)
    expect(angle(away, TOP)).toBeCloseTo(8 * DEGREE)

    // This rock is far away, and in the middle just before the time is over.
    state.rocks.clear()
    const start = pointAround(TOP, 1, 20 * DEGREE)
    const rock = spawnRock(state, start, ROCK_LARGE_SIZE, engine.rng)
    const { x, y, z } = start
    rock.angularVelocity = rock.angularVelocity.scale(0)
    Object.assign(rock.angularVelocity, {
      x: y * TOP.z - z * TOP.y,
      y: z * TOP.x - x * TOP.z,
      z: x * TOP.y - y * TOP.x,
    })
    const speed = ((20 * DEGREE) / SOON) * 1000
    rock.angularVelocity = rock.angularVelocity.normalize().scale(speed)
    expect(findFreePlace(state, TOP, 0)).toEqual(TOP)
    const place = findFreePlace(state, TOP, SOON)
    for (let ms = 0; ms < SOON; ms += TICK) {
      engine.tick({}, TICK)
      const room = angle(place, rock) - ROCK_LARGE_RADIUS / RADIUS
      expect(room).toBeGreaterThan(4.9 * DEGREE)
    }
  })
})
