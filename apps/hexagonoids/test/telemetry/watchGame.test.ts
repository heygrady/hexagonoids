import { pointAround, type ShipState } from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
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

let sim: WasmSimulation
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
    sim.tick({}, TICK, watcher.hooks)
    watcher.look(TICK)
  }
}

const shipOf = (playerId: string): ShipState => {
  const { state } = sim
  const ship = state.ships.get(state.players.get(playerId)?.shipId ?? '')
  if (ship === undefined) throw new Error(`${playerId} has no ship`)
  return ship
}
const opponent = () => {
  const { players } = sim.state
  const id = [...players.keys()].find((each) => each !== DEFAULT_PLAYER_ID)
  if (id === undefined) throw new Error('There is no opponent')
  return id
}

beforeEach(() => {
  sim = WasmSimulation.create({
    seed: 'telemetry',
    personId: DEFAULT_PLAYER_ID,
  })
  sim.handle.setRockSupply(false)
  sim.syncState()
  events = []
  setSink((event) => events.push(event))
  isOnScreen = true
  watcher = watchGame({
    state: sim.state,
    createSeenTest: () => () => isOnScreen,
    zoom: () => 1,
    pilotOf: (playerId) =>
      playerId === DEFAULT_PLAYER_ID ? {} : { goal: 'hunter', generation: 7 },
    describeGame: () => ({ game: sim.state.mode }),
    hasMusic: () => true,
  })
})
afterEach(() => {
  setSink(undefined)
  sim.dispose()
})

it('records nothing before a game', () => {
  play(500)
  expect(events).toEqual([])
})

it('records each game once', () => {
  sim.startArena(0, 0)
  play(200)
  sim.handle.startOverseer(0, 1)
  sim.syncState()
  play(200)
  expect(recorded(gameStarted)).toEqual([
    { game: 'arena' },
    { game: 'overseer' },
  ])
})

describe('a lost ship', () => {
  it('says which rock it was, and how the ship flew', () => {
    sim.startArena(0, 0)
    // A new ship is safe for a while.
    play(6000)
    sim.spawnRockAt(shipOf(DEFAULT_PLAYER_ID), 1)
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
    sim.startArena(0, 0)
    play(6000)
    sim.tick(
      {
        [DEFAULT_PLAYER_ID]: {
          left: false,
          right: false,
          thrust: false,
          fire: true,
        },
      },
      TICK,
      watcher.hooks
    )
    watcher.look(TICK)
    play(100)
    const [bullet] = sim.state.bullets.values()
    if (bullet === undefined) throw new Error('There is no bullet')
    const rockId = sim.spawnRockAt(bullet, 0)
    const value = sim.state.rocks.get(rockId)?.value ?? 0
    play(100)
    sim.spawnRockAt(shipOf(DEFAULT_PLAYER_ID), 2)
    play(12_000)
    sim.spawnRockAt(shipOf(DEFAULT_PLAYER_ID), 2)
    play(100)
    const [first, second] = recorded(shipLost)
    expect(first).toMatchObject({ shots: 1, rocksHit: 1, points: value })
    expect(second).toMatchObject({ shots: 0, rocksHit: 0, points: 0 })
  })

  it('says who flew it, who shot it, and how much of it the person saw', () => {
    sim.startArena(1, 0)
    // Until the opponent is there and nobody is safe any more.
    play(20_000)
    isOnScreen = false
    play(20_000)
    const target = shipOf(opponent())
    events = []
    sim.handle.spawnBulletAt(
      0,
      target.x,
      target.y,
      target.z,
      target.orientation.x,
      target.orientation.y,
      target.orientation.z,
      target.orientation.w,
      0,
      0,
      0
    )
    sim.syncState()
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
    sim.startArena(1, 0)
    play(20_000)
    const me = shipOf(DEFAULT_PLAYER_ID)
    const opp = opponent()
    const oppPid = sim.toPlayerNum(opp)
    if (oppPid !== undefined) {
      sim.handle.destroyShip(Number(shipOf(opp).id))
      sim.handle.spawnShipAt(
        oppPid,
        me.x,
        me.y,
        me.z,
        me.orientation.x,
        me.orientation.y,
        me.orientation.z,
        me.orientation.w,
        0,
        0,
        0
      )
      sim.syncState()
      watcher.look(0)
    }
    play(100)
    const crashes = recorded(shipLost).map(
      ({ who, cause, by }: FieldsOf<typeof shipLost>) => [who, cause, by]
    )
    expect(crashes).toHaveLength(2)
    expect(crashes).toContainEqual(['me', 'ship', opp])
    expect(crashes).toContainEqual([opp, 'ship', 'me'])
  })
})

it('records each round of an arena with the points of everybody', () => {
  sim.startArena(1, 0)
  for (let i = 0; i < 30 && recorded(roundDone).length === 0; i++) {
    play(6000)
    const me = sim.state.ships.get(
      sim.state.players.get(DEFAULT_PLAYER_ID)?.shipId ?? ''
    )
    if (me !== undefined) sim.spawnRockAt(me, 2)
    play(100)
  }
  const [round, ...others] = recorded(roundDone)
  expect(others).toHaveLength(0)
  expect(round).toEqual({
    number: 1,
    seconds: expect.any(Number),
    points: { me: expect.any(Number), [opponent()]: expect.any(Number) },
  })
  expect(round?.seconds).toBeCloseTo(sim.state.now / 1000, 0)
})

it('sums up what was around the player every ten seconds', () => {
  sim.startArena(1, 0)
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
  sim.spawnRockAt({ x: 0, y: -1, z: 0 }, 0)
  sim.spawnRockAt({ x: 0, y: -1, z: 0 }, 0)
  play(10_000)
  expect(recorded(worldSeen)[1]).toMatchObject({ rocks: 2, fewest: 2, most: 2 })
})

it('counts what is within 16 degrees of the ship besides what is seen', () => {
  sim.startArena(0, 0)
  play(100)
  isOnScreen = false
  const ship = shipOf(DEFAULT_PLAYER_ID)
  const degrees = (angle: number) => {
    const point = pointAround(ship, 1, (angle * Math.PI) / 180)
    sim.spawnRockAt(point, 0)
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
  sim.startArena(0, 0)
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
