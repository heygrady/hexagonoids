import type { EngineInstance } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  crossingToTheRight,
  flyFar,
  look,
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
function hits(engine: EngineInstance, rockId: string): boolean {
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
})
