import {
  BULLET_SPEED,
  type EngineInstance,
  MAX_SPEED,
  ROCK_LARGE_SIZE,
  spawnRock,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { buildRockPerceptionPrecompute } from '../../src/encoding/collectObservations.js'
import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import {
  CONE_COUNT,
  FEATURES_PER_CONE,
  GLOBAL_FEATURES,
} from '../../src/encoding/encodingPresets.js'
import { MAX_CLOSING_SPEED } from '../../src/utils/constants.js'
import {
  DT_MS,
  flyFar,
  getShip,
  PLAYER_ID,
  press,
  putRock,
  quarterTurnRight,
  SEEDS,
  shoot,
  startFlight,
  stop,
} from '../helpers/flight.js'

const BULLETS_START = GLOBAL_FEATURES + CONE_COUNT * FEATURES_PER_CONE

function look(engine: EngineInstance): number[] {
  return encodeGameState(
    engine.state,
    PLAYER_ID,
    undefined,
    undefined,
    undefined,
    engine
  )
}

function readHit(inputs: number[], base: number) {
  const [proximity, bearing, right, forward] = inputs.slice(base, base + 4)
  if (
    proximity == null ||
    bearing == null ||
    right == null ||
    forward == null
  ) {
    throw new Error(`No numbers at ${base}`)
  }
  return { proximity, bearing, right, forward }
}

/** The four numbers for the only rock in sight, and the direction it is in. */
function lookAtRock(engine: EngineInstance) {
  const inputs = look(engine)
  const hits = Array.from({ length: CONE_COUNT }, (_, cone) => ({
    cone,
    ...readHit(inputs, GLOBAL_FEATURES + cone * FEATURES_PER_CONE),
  })).filter((hit) => hit.proximity !== 0)
  const [hit] = hits
  if (hit == null || hits.length > 1) {
    throw new Error(`Expected one rock in sight, found ${hits.length}`)
  }
  return hit
}

function lookAtBullet(engine: EngineInstance) {
  return readHit(look(engine), BULLETS_START)
}

const FLIGHTS = [
  { when: 'before a flight', fly: () => {} },
  { when: 'after a long flight', fly: flyFar },
]

describe.each(FLIGHTS)('the direction of a rock, $when', ({ fly }) => {
  it.each(SEEDS)('is 0, 0.5, ±1 and -0.5 around the ship (seed %s)', (seed) => {
    const engine = startFlight(seed)
    fly(engine)
    stop(engine)

    // One shot each way. The ship ends as it started, after a whole turn.
    const places = []
    for (let i = 0; i < 4; i++) {
      places.push(shoot(engine))
      quarterTurnRight(engine)
    }

    const bearings = places.map((place) => {
      const rock = putRock(engine, place)
      const { bearing } = lookAtRock(engine)
      engine.mutate((state) => state.rocks.delete(rock.id))
      return bearing
    })
    const [ahead, right, behind, left] = bearings
    expect(ahead).toBeCloseTo(0, 5)
    expect(right).toBeCloseTo(0.5, 5)
    expect(Math.abs(behind ?? 0)).toBeCloseTo(1, 5)
    expect(left).toBeCloseTo(-0.5, 5)
  })

  it.each([
    { button: 'right', side: 1, cone: 4 },
    { button: 'left', side: -1, cone: 3 },
  ])('is $button for a rock that the $button button turns toward', (row) => {
    const engine = startFlight('buttons')
    fly(engine)
    stop(engine)
    const ship = getShip(engine)
    const yaw = ship.yaw
    press(engine, { [row.button]: true }, 5)
    const place = shoot(engine)
    ship.yaw = yaw
    putRock(engine, place)

    const { bearing, cone } = lookAtRock(engine)
    expect(bearing * row.side).toBeGreaterThan(0.01)
    expect(bearing * row.side).toBeLessThan(0.25)
    expect(cone).toBe(row.cone)
  })
})

describe.each(FLIGHTS)('speeds, $when', ({ fly }) => {
  it.each(SEEDS)('a ship under thrust moves forward (seed %s)', (seed) => {
    const engine = startFlight(seed)
    fly(engine)
    stop(engine)
    press(engine, { thrust: true }, 30)

    // The speed it has, from the ground it covers in one tick.
    const ship = getShip(engine)
    const { x, y, z } = ship
    const [right, forward] = look(engine)
    press(engine, {})
    const moved = Math.hypot(ship.x - x, ship.y - y, ship.z - z)
    const speed = moved / (DT_MS / 1000) / MAX_SPEED

    expect(right).toBeCloseTo(0, 5)
    expect(forward).toBeGreaterThan(0.3)
    expect(forward).toBeCloseTo(speed, 1)
  })

  it('a ship that turns right while it drifts moves to its left', () => {
    const engine = startFlight('drift')
    fly(engine)
    stop(engine)
    press(engine, { thrust: true }, 30)
    const [, forward] = look(engine)
    quarterTurnRight(engine)

    const [right, forwardAfter] = look(engine)
    expect(right).toBeCloseTo(-(forward ?? 0), 5)
    expect(forwardAfter).toBeCloseTo(0, 5)
  })

  it('a bullet flies forward, also from a moving ship', () => {
    const engine = startFlight('bullet')
    fly(engine)
    press(engine, { fire: true })

    const bullet = lookAtBullet(engine)
    const top = BULLET_SPEED / MAX_CLOSING_SPEED
    expect(bullet.bearing).toBeCloseTo(0, 2)
    expect(bullet.right).toBeCloseTo(0, 2)
    expect(bullet.forward).toBeCloseTo(top, 2)
  })

  it.each(SEEDS)('a rock beside a moving ship (seed %s)', (seed) => {
    const engine = startFlight(seed)
    fly(engine)
    stop(engine)
    quarterTurnRight(engine)
    const place = shoot(engine)
    press(engine, { thrust: true, left: true }, 10)
    spawnRock(engine.state, place, ROCK_LARGE_SIZE, engine.rng)

    // Where the rock is on the sheet under the ship, before and after a tick in
    // which the ship does not turn.
    const watch = () => {
      engine.invalidateSpatialIndex()
      const [rock] = buildRockPerceptionPrecompute(
        getShip(engine),
        engine
      ).rocks
      if (rock == null) throw new Error('Expected a rock in sight')
      return rock
    }
    const before = watch()
    press(engine, {})
    const after = watch()
    const seconds = DT_MS / 1000
    expect(after.velocityRight).toBeCloseTo(
      (after.localX - before.localX) / seconds,
      2
    )
    expect(after.velocityForward).toBeCloseTo(
      (after.localY - before.localY) / seconds,
      2
    )
  })

  it('a rock ahead that flies along with the ship does not move', () => {
    const engine = startFlight('together')
    fly(engine)
    stop(engine)
    const place = shoot(engine)
    press(engine, { thrust: true }, 30)
    const ship = getShip(engine)
    putRock(engine, place, ship.angularVelocity.clone())

    const { right, forward } = lookAtRock(engine)
    expect(right).toBeCloseTo(0, 5)
    expect(forward).toBeCloseTo(0, 5)
  })

  it('a rock ahead that comes at the ship moves backward', () => {
    const engine = startFlight('closing')
    fly(engine)
    stop(engine)
    const place = shoot(engine)
    // A thing that flies ahead, the other way round.
    press(engine, { fire: true })
    const [bullet] = engine.state.bullets.values()
    if (bullet == null) throw new Error('Expected a bullet')
    const rock = putRock(engine, place, bullet.angularVelocity.scale(-0.2))
    engine.mutate((state) => state.bullets.clear())

    const before = lookAtRock(engine)
    expect(before.right).toBeCloseTo(0, 5)
    expect(before.forward).toBeLessThan(-0.1)

    press(engine, {}, 3)
    expect(engine.state.rocks.has(rock.id)).toBe(true)
    expect(lookAtRock(engine).proximity).toBeGreaterThan(before.proximity)
  })

  it('a rock ahead that crosses to the right moves right', () => {
    const engine = startFlight('crossing')
    fly(engine)
    stop(engine)
    const place = shoot(engine)
    // A bullet fired to the right shows which way that is.
    quarterTurnRight(engine)
    press(engine, { fire: true })
    const [bullet] = engine.state.bullets.values()
    if (bullet == null) throw new Error('Expected a bullet')
    for (let i = 0; i < 3; i++) quarterTurnRight(engine)
    putRock(engine, place, bullet.angularVelocity.scale(0.2))
    engine.mutate((state) => state.bullets.clear())

    const before = lookAtRock(engine)
    expect(before.right).toBeGreaterThan(0.1)
    expect(before.forward).toBeCloseTo(0, 5)

    press(engine, {}, 3)
    expect(before.bearing).toBeCloseTo(0, 5)
    expect(lookAtRock(engine).bearing).toBeGreaterThan(0.01)
  })
})
