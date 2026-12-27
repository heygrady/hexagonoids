import type { RNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createGame,
  createOpponentPilots,
  createRulePilot,
  type EngineInstance,
  type GameState,
  getShipAxes,
  headingTowardPoint,
  type Pilot,
  type PilotHabits,
  type PlayerInputState,
  resetIdCounter,
  rollHabits,
  ROCK_LARGE_SIZE,
  ROCK_SMALL_SIZE,
  type SpatialPoint,
  spawnRock,
  spawnShip,
  startArena,
  startPlayer,
} from '../../src/index.js'
import { createTestRng } from '../helpers/createTestRng.js'

const DEG = Math.PI / 180
const TICK = 1000 / 60

/** No mistakes, so that the tests can tell what it wants. */
const STEADY: PilotHabits = {
  reaction: 100,
  aimError: 0,
  steadiness: 3 * DEG,
  trigger: 1,
  keepAway: 10 * DEG,
  nerve: 1.8,
  cruise: 10 * DEG,
}

let engine: EngineInstance
let state: GameState
let rng: RNG

const ship = () => {
  const found = state.ships.get(state.players.get('p')?.shipId ?? '')
  if (found === undefined) throw new Error('The ship is lost')
  return found
}

/** A point as the pilot sees it, in degrees along the globe. */
const placeAt = (ahead: number, right: number): SpatialPoint => {
  const { x, y, z } = ship()
  const axes = getShipAxes(ship())
  const distance = Math.hypot(ahead, right)
  const cos = Math.cos(distance * DEG)
  const sin = Math.sin(distance * DEG) / distance
  return {
    x: x * cos + (axes.forwardX * ahead + axes.rightX * right) * sin,
    y: y * cos + (axes.forwardY * ahead + axes.rightY * right) * sin,
    z: z * cos + (axes.forwardZ * ahead + axes.rightZ * right) * sin,
  }
}

const rockAt = (ahead: number, right: number, size: 0 | 2) => {
  const place = placeAt(ahead, right)
  return spawnRock(state, place, size, rng, headingTowardPoint(place, ship()))
}

/** Fly for some seconds. Returns the keys of each tick. */
const fly = (pilot: Pilot, seconds: number): PlayerInputState[] => {
  const pressed: PlayerInputState[] = []
  for (let time = 0; time < seconds * 1000; time += TICK) {
    const keys = pilot.fly(state, 'p')
    pressed.push(keys)
    engine.tick({ p: keys }, TICK)
  }
  return pressed
}

beforeEach(() => {
  resetIdCounter()
  engine = createGame({ seed: 'pilot' })
  state = engine.state
  state.rockSupply = false
  rng = createTestRng()
  startPlayer(state, 'p', rng)
})

describe('createRulePilot', () => {
  it('waits one look before it does anything', () => {
    rockAt(10, 10, ROCK_SMALL_SIZE)
    const pressed = fly(createRulePilot(rng, STEADY), 1)
    const first = pressed.findIndex(({ right }) => right)
    expect(first * TICK).toBeGreaterThanOrEqual(STEADY.reaction * 0.8)
    expect(first * TICK).toBeLessThan(STEADY.reaction * 3)
  })

  it.each([
    ['left', -8],
    ['right', 8],
  ] as const)('turns %s to a rock on that side', (key, right) => {
    rockAt(6, right, ROCK_SMALL_SIZE)
    const pressed = fly(createRulePilot(rng, STEADY), 0.4)
    const other = key === 'left' ? 'right' : 'left'
    expect(pressed.some((keys) => keys[key])).toBe(true)
    expect(pressed.some((keys) => keys[other])).toBe(false)
  })

  it('shoots a rock that comes at it', () => {
    rockAt(12, 4, ROCK_SMALL_SIZE)
    fly(createRulePilot(rng, STEADY), 3)
    expect(state.rocks.size).toBe(0)
    expect(ship().alive).toBe(true)
  })

  it('gets out of the way of a rock that it does not shoot', () => {
    // The large one is close, and without a trigger there is only one way to stay whole.
    rockAt(14, 0, ROCK_LARGE_SIZE)
    const pressed = fly(createRulePilot(rng, { ...STEADY, trigger: 0 }), 8)
    expect(pressed.some(({ thrust }) => thrust)).toBe(true)
    expect(state.players.get('p')?.diedAt).toBeNull()
  })

  it('flies to another ship that is far away, and shoots at it when it is near', () => {
    const start = placeAt(-40, 10)
    const target = spawnShip(state, 'other', start, rng)
    const pilot = createRulePilot(rng, STEADY)
    const distance = () =>
      Math.acos(
        target.x * ship().x + target.y * ship().y + target.z * ship().z
      ) / DEG
    const first = fly(pilot, 1)
    expect(first.some(({ fire }) => fire)).toBe(false)
    const then = fly(pilot, 6)
    expect(distance()).toBeLessThan(25)
    expect(then.some(({ fire }) => fire)).toBe(true)
  })

  it('lets go of all keys without a ship', () => {
    const keys = createRulePilot(rng, STEADY).fly(state, 'nobody')
    expect(Object.values(keys)).toEqual([false, false, false, false])
  })

  it('stays alive among rocks, and shoots them', () => {
    // One game says little: in 1 of 20 the pilot has not hit anything after half a minute.
    const scores = Array.from({ length: 10 }, (_, i) => {
      const game = createGame({ seed: `rocks-${i}` })
      startArena(game.state, 'p', 0, game.rng, 80)
      const pilot = createRulePilot(game.rng, STEADY)
      for (let ms = 0; ms < 30_000; ms += TICK) {
        game.tick({ p: pilot.fly(game.state, 'p') }, TICK)
      }
      expect(game.state.endedAt).toBeNull()
      return game.state.players.get('p')?.score ?? 0
    })
    expect(scores.filter((score) => score > 0).length).toBeGreaterThanOrEqual(8)
  })
})

describe('rollHabits', () => {
  it('gives every pilot its own', () => {
    const habits = Array.from({ length: 10 }, () => rollHabits(rng))
    for (const key of Object.keys(STEADY) as (keyof PilotHabits)[]) {
      expect(new Set(habits.map((h) => h[key])).size).toBe(10)
    }
  })
})

describe('createOpponentPilots', () => {
  it('flies the opponents and nobody else, with new pilots in a new game', () => {
    let pilots = 0
    const flyOpponents = createOpponentPilots(() => {
      pilots++
      return createRulePilot(rng)
    })
    expect(flyOpponents(state)).toEqual({})

    startArena(state, 'p', 3, rng)
    expect(Object.keys(flyOpponents(state))).toHaveLength(3)
    flyOpponents(state)
    expect(pilots).toBe(3)

    state.now += 1000
    startArena(state, 'p', 2, rng)
    flyOpponents(state)
    expect(pilots).toBe(5)
  })
})
