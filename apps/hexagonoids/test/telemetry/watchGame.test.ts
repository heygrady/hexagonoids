import {
  createGame,
  type EngineInstance,
  fireBullet,
  pointAround,
  type ShipState,
  spawnRock,
  startArena,
  startOverseer,
} from '@heygrady/hexagonoids-engine'
import {
  type FieldsOf,
  framesDrawn,
  gameStarted,
  roundDone,
  shipLost,
  worldSeen,
} from '@heygrady/hexagonoids-telemetry'
import {
  type EventType,
  type RecordedEvent,
  setSink,
} from '@heygrady/telemetry'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import {
  type GameWatcher,
  watchGame,
} from '../../src/components/hexagonoids/telemetry/watchGame'

const TICK = 16

let engine: EngineInstance
let events: RecordedEvent[]
let watcher: GameWatcher
let isOnScreen: boolean

/** What was recorded of one type. */
const recorded = <Fields extends object>({ name }: EventType<Fields>) =>
  events
    .filter((event) => event.name === name)
    .map(({ fields }) => fields as Fields)

const play = (milliseconds: number) => {
  for (let ms = 0; ms < milliseconds; ms += TICK) {
    engine.tick({}, TICK, watcher.hooks)
    watcher.look(TICK)
  }
}

const shipOf = (playerId: string): ShipState => {
  const { state } = engine
  const ship = state.ships.get(state.players.get(playerId)?.shipId ?? '')
  if (ship === undefined) throw new Error(`${playerId} has no ship`)
  return ship
}
const opponent = () => {
  const { players } = engine.state
  const id = [...players.keys()].find((each) => each !== DEFAULT_PLAYER_ID)
  if (id === undefined) throw new Error('There is no opponent')
  return id
}
/** Puts something where a ship is. */
const moveOnto = (
  thing: Pick<ShipState, 'orientation' | 'x' | 'y' | 'z'>,
  { orientation, x, y, z }: ShipState
) => Object.assign(thing, { orientation: orientation.clone(), x, y, z })

beforeEach(() => {
  engine = createGame({ seed: 'telemetry' })
  engine.state.rockSupply = false
  events = []
  setSink((event) => events.push(event))
  isOnScreen = true
  watcher = watchGame({
    state: engine.state,
    createSeenTest: () => () => isOnScreen,
    zoom: () => 1,
    pilotOf: (playerId) =>
      playerId === DEFAULT_PLAYER_ID ? {} : { goal: 'hunter', generation: 7 },
    describeGame: () => ({ game: engine.state.mode }),
    hasMusic: () => true,
  })
})
afterEach(() => setSink(undefined))

it('records nothing before a game', () => {
  play(500)
  expect(events).toEqual([])
})

it('records each game once', () => {
  const { state, rng } = engine
  startArena(state, DEFAULT_PLAYER_ID, 0, rng)
  play(200)
  startOverseer(state, DEFAULT_PLAYER_ID, 1, rng)
  play(200)
  expect(recorded(gameStarted)).toEqual([
    { game: 'arena' },
    { game: 'overseer' },
  ])
})

describe('a lost ship', () => {
  it('says which rock it was, and how the ship flew', () => {
    const { state, rng } = engine
    startArena(state, DEFAULT_PLAYER_ID, 0, rng)
    // A new ship is safe for a while.
    play(6000)
    spawnRock(state, shipOf(DEFAULT_PLAYER_ID), 1, rng)
    play(100)
    const [death] = recorded(shipLost)
    // The person always sees the own ship, and no network flies it.
    expect(death).toEqual({
      version: 2,
      who: 'me',
      cause: 'rock',
      by: 1,
      speed: 0,
      thrust: false,
      seconds: expect.closeTo(6, 0),
      points: 0,
      shots: 0,
      rocksHit: 0,
      shipsHit: 0,
    })
  })

  it('counts what that ship did, and not the one before', () => {
    const { state, rng } = engine
    startArena(state, DEFAULT_PLAYER_ID, 0, rng)
    play(6000)
    fireBullet(state, shipOf(DEFAULT_PLAYER_ID), rng)
    play(100)
    const [bullet] = state.bullets.values()
    if (bullet === undefined) throw new Error('There is no bullet')
    const { value } = spawnRock(state, bullet, 0, rng)
    play(100)
    spawnRock(state, shipOf(DEFAULT_PLAYER_ID), 2, rng)
    play(12_000)
    spawnRock(state, shipOf(DEFAULT_PLAYER_ID), 2, rng)
    play(100)
    const [first, second] = recorded(shipLost)
    expect(first).toMatchObject({ shots: 1, rocksHit: 1, points: value })
    expect(second).toMatchObject({ shots: 0, rocksHit: 0, points: 0 })
  })

  it('says who flew it, who shot it, and how much of it the person saw', () => {
    const { state, rng } = engine
    startArena(state, DEFAULT_PLAYER_ID, 1, rng)
    // Until the opponent is there and nobody is safe any more.
    play(20_000)
    isOnScreen = false
    play(20_000)
    const target = shipOf(opponent())
    events = []
    fireBullet(state, shipOf(DEFAULT_PLAYER_ID), rng)
    const bullet = [...state.bullets.values()].at(-1)
    if (bullet === undefined) throw new Error('There is no bullet')
    moveOnto(bullet, target)
    play(100)
    const [death] = recorded(shipLost)
    expect(death).toMatchObject({
      who: opponent(),
      goal: 'hunter',
      generation: 7,
      cause: 'shot',
      by: 'me',
      seenLast: false,
    })
    expect(death?.seen).toBeGreaterThan(0.1)
    expect(death?.seen).toBeLessThan(0.6)
  })

  it('names the other one when two ships crash', () => {
    const { state, rng } = engine
    startArena(state, DEFAULT_PLAYER_ID, 1, rng)
    play(20_000)
    moveOnto(shipOf(opponent()), shipOf(DEFAULT_PLAYER_ID))
    play(100)
    const crashes = recorded(shipLost).map(
      ({ who, cause, by }: FieldsOf<typeof shipLost>) => [who, cause, by]
    )
    expect(crashes).toHaveLength(2)
    expect(crashes).toContainEqual(['me', 'ship', opponent()])
    expect(crashes).toContainEqual([opponent(), 'ship', 'me'])
  })
})

it('records each round of an arena with the points of everybody', () => {
  const { state, rng } = engine
  startArena(state, DEFAULT_PLAYER_ID, 1, rng)
  for (let i = 0; i < 30 && recorded(roundDone).length === 0; i++) {
    play(6000)
    const me = state.ships.get(
      state.players.get(DEFAULT_PLAYER_ID)?.shipId ?? ''
    )
    if (me !== undefined) spawnRock(state, me, 2, rng)
    play(100)
  }
  const [round, ...others] = recorded(roundDone)
  expect(others).toHaveLength(0)
  expect(round).toEqual({
    number: 1,
    seconds: expect.any(Number),
    points: { me: expect.any(Number), [opponent()]: expect.any(Number) },
  })
  expect(round?.seconds).toBeCloseTo(state.now / 1000, 0)
})

it('sums up what was around the player every ten seconds', () => {
  const { state, rng } = engine
  startArena(state, DEFAULT_PLAYER_ID, 1, rng)
  play(9900)
  expect(recorded(worldSeen)).toHaveLength(0)
  play(200)
  expect(recorded(worldSeen)).toEqual([
    {
      version: 2,
      seconds: 10,
      rocks: 0,
      fewest: 0,
      most: 0,
      ships: expect.any(Number),
      company: expect.any(Number),
      near: {
        rocks: 0,
        ships: expect.any(Number),
        company: expect.any(Number),
      },
      zoom: 1,
    },
  ])
  // The next ones have nothing of the first ten seconds in them.
  spawnRock(state, { x: 0, y: -1, z: 0 }, 0, rng)
  spawnRock(state, { x: 0, y: -1, z: 0 }, 0, rng)
  play(10_000)
  expect(recorded(worldSeen)[1]).toMatchObject({ rocks: 2, fewest: 2, most: 2 })
})

it('counts what is within 16 degrees of the ship besides what is seen', () => {
  const { state, rng } = engine
  startArena(state, DEFAULT_PLAYER_ID, 0, rng)
  play(100)
  isOnScreen = false
  const ship = shipOf(DEFAULT_PLAYER_ID)
  const degrees = (angle: number) => {
    const point = pointAround(ship, 1, (angle * Math.PI) / 180)
    const { value: rock } = spawnRock(state, point, 0, rng)
    return rock
  }
  degrees(15)
  degrees(17)
  // Nothing moves, so that they stay there.
  for (let i = 0; i < 10_000 / TICK; i++) watcher.look(TICK)
  expect(recorded(worldSeen)[0]).toMatchObject({
    rocks: 0,
    near: { rocks: 1, ships: 0, company: 0 },
  })
})

it('sums up the pictures, and not the pause before one', () => {
  const { state, rng } = engine
  startArena(state, DEFAULT_PLAYER_ID, 0, rng)
  watcher.look(0)
  for (let i = 0; i < 590; i++) watcher.look(16)
  for (let i = 0; i < 12; i++) watcher.look(48)
  const [frames] = recorded(framesDrawn)
  expect(frames).toMatchObject({
    median: 16,
    slowest: 48,
    ships: 1,
    music: true,
  })
  // Two are left out in each of the slow ones.
  expect(frames?.dropped).toBe(2 * ((frames?.pictures ?? 0) - 590))
})
