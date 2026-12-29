import { ROCK_LARGE_SIZE, ROCK_SMALL_SIZE } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { INPUTS } from '../../src/encoding/layout.js'
import { aimAt } from '../../src/encoding/sightings.js'
import type { WasmSimulation } from '../../src/native/wasmSimulation.js'

import {
  crossingToTheRight,
  flyFar,
  look,
  PLAYER_ID,
  press,
  putRock,
  quarterTurnRight,
  SEEDS,
  shoot,
  startFlight,
  stop,
  turnBy,
} from '../helpers/flight.js'

/** Fires now, and says whether the shot hits the rock. */
function hits(engine: WasmSimulation, rockId: string): boolean {
  press(engine, { fire: true })
  press(engine, {}, 30)
  return !engine.state.rocks.has(rockId)
}

describe('sights', () => {
  it.each(SEEDS)('lead a rock that crosses (seed %s)', (seed) => {
    const engine = startFlight(seed)
    flyFar(engine)
    stop(engine)
    const place = shoot(engine)
    const rock = putRock(engine, place, crossingToTheRight(engine, 0.45))

    // It flies to the right, so a shot straight at it is too late.
    const { turn, onTarget } = look(engine).rockSight
    expect(turn).toBeGreaterThan(0.05)
    expect(onTarget).toBeLessThan(0.9)

    turnBy(engine, turn)
    expect(look(engine).rockSight.turn).toBeCloseTo(0, 5)
    expect(look(engine).rockSight.onTarget).toBe(1)
    expect(hits(engine, rock.id)).toBe(true)
  })

  it('are off target for a rock behind the ship', () => {
    const engine = startFlight('behind')
    const place = shoot(engine)
    quarterTurnRight(engine)
    quarterTurnRight(engine)
    const rock = putRock(engine, place)
    expect(Math.abs(look(engine).rockSight.turn)).toBeCloseTo(1, 5)
    expect(look(engine).rockSight.onTarget).toBe(0)
    expect(hits(engine, rock.id)).toBe(false)
  })

  it('tightens onTarget cone to 4 degrees and guards unreachable intercepts', () => {
    // 5 degrees off dead ahead on a tiny point target must be 0 (previously > 0.6 at 15 deg).
    const fiveDeg = (5 * Math.PI) / 180
    const offByFive = aimAt({
      right: Math.sin(fiveDeg) * 0.1,
      ahead: Math.cos(fiveDeg) * 0.1,
      speedRight: 0,
      speedAhead: 0,
      radius: 0,
    })
    expect(offByFive.onTarget).toBe(0)

    // Faster than bullet speed (a <= 0): falls back to direct bearing with onTarget = 0.
    const tooFast = aimAt({
      right: 0.1,
      ahead: 0,
      speedRight: 1,
      speedAhead: 0,
      radius: 0.01,
    })
    expect(tooFast.onTarget).toBe(0)
    expect(tooFast.turn).toBeCloseTo(0.5, 5)
  })

  it('tracks small rocks separately for Burst Reserve refueling sights', () => {
    const engine = startFlight('small-fuel')
    flyFar(engine)
    stop(engine)
    const ahead = shoot(engine)
    const large = putRock(engine, ahead)
    large.size = ROCK_LARGE_SIZE

    const beforeSmall = encodeGameState(engine.state, PLAYER_ID)
    expect(beforeSmall[INPUTS.smallRockSight]).toBe(0)
    expect(beforeSmall[INPUTS.smallRockSight + 1]).toBe(0)

    quarterTurnRight(engine)
    const rightSpot = shoot(engine)
    const small = putRock(engine, rightSpot)
    small.size = ROCK_SMALL_SIZE

    const afterSmall = encodeGameState(engine.state, PLAYER_ID)
    expect(afterSmall[INPUTS.smallRockSight]).toBeCloseTo(0, 5)
    expect(afterSmall[INPUTS.smallRockSight + 1]).toBe(1)
  })
})
