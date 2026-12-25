import type { EngineInstance, GameState } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'
import type {
  ConeIndex,
  CurriculumScenarioParams,
} from '../../src/curriculum/generateCurriculumScenario.js'
import { createCurriculumGameState } from '../../src/curriculum/generateCurriculumScenario.js'
import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import {
  CONE_COUNT,
  FEATURES_PER_CONE,
  GLOBAL_FEATURES,
} from '../../src/encoding/encodingPresets.js'

const PLAYER_ID = 'player-1'

function makeParams(
  overrides: Partial<CurriculumScenarioParams> = {}
): CurriculumScenarioParams {
  return {
    coneIndex: 0,
    variant: 'direct-towards',
    rockSize: 2,
    lateralOffset: 0,
    ...overrides,
  }
}

describe('createCurriculumGameState', () => {
  it('creates a game state with exactly 1 rock', () => {
    const { engine } = createCurriculumGameState(makeParams(), 'test-seed', 33)
    expect(engine.state.rocks.size).toBe(1)
  })

  it('has a player with a ship', () => {
    const { engine } = createCurriculumGameState(makeParams(), 'test-seed', 33)
    const player = engine.state.players.get(PLAYER_ID)
    expect(player).toBeDefined()
    expect(player!.shipId).toBeTruthy()
    const ship = engine.state.ships.get(player!.shipId!)
    expect(ship).toBeDefined()
    expect(ship!.alive).toBe(true)
  })

  it('wave spawning is suppressed', () => {
    const { engine } = createCurriculumGameState(makeParams(), 'test-seed', 33)
    const player = engine.state.players.get(PLAYER_ID)
    expect(player!.nextWaveCheckAt).toBe(engine.state.now + 999999)
    expect(player!.lastRockEncounterAt).toBe(engine.state.now)
  })

  it('maxTicks is positive and finite', () => {
    const { maxTicks } = createCurriculumGameState(
      makeParams(),
      'test-seed',
      33
    )
    expect(maxTicks).toBeGreaterThan(0)
    expect(Number.isFinite(maxTicks)).toBe(true)
  })

  it('rock is near SOI edge for direct-towards variant', () => {
    const { engine } = createCurriculumGameState(
      makeParams({ variant: 'direct-towards' }),
      'test-seed',
      33
    )
    const player = engine.state.players.get(PLAYER_ID)
    const ship = engine.state.ships.get(player!.shipId!)!
    const rock = [...engine.state.rocks.values()][0]!

    // Compute angular distance between ship and rock
    const dot =
      (ship.x ?? 0) * (rock.x ?? 0) +
      (ship.y ?? 1) * (rock.y ?? 0) +
      (ship.z ?? 0) * (rock.z ?? 0)
    const angularDist = Math.acos(Math.max(-1, Math.min(1, dot)))

    // Should be approximately SOI_ANGULAR_RADIUS (~0.5 rad)
    expect(angularDist).toBeGreaterThan(0.3)
    expect(angularDist).toBeLessThan(0.7)
  })

  it('produces different states for different seeds', () => {
    const a = createCurriculumGameState(makeParams(), 'seed-a', 33)
    const b = createCurriculumGameState(makeParams(), 'seed-b', 33)

    // Ships should be at different positions (seeded random spawn)
    const shipA = [...a.engine.state.ships.values()][0]!
    const shipB = [...b.engine.state.ships.values()][0]!

    const dot =
      (shipA.x ?? 0) * (shipB.x ?? 0) +
      (shipA.y ?? 1) * (shipB.y ?? 1) +
      (shipA.z ?? 0) * (shipB.z ?? 0)

    // Different seeds should produce different positions (not exactly the same)
    expect(dot).not.toBeCloseTo(1.0, 5)
  })

  it('works for all variants', () => {
    const variants = [
      'direct-towards',
      'direct-away',
      'lateral-left',
      'lateral-right',
    ] as const
    for (const variant of variants) {
      const { engine, maxTicks } = createCurriculumGameState(
        makeParams({ variant }),
        'test-seed',
        33
      )
      expect(engine.state.rocks.size).toBe(1)
      expect(maxTicks).toBeGreaterThan(0)
    }
  })

  it('works for all rock sizes', () => {
    for (const rockSize of [0, 1, 2] as const) {
      const { engine } = createCurriculumGameState(
        makeParams({ rockSize }),
        'test-seed',
        33
      )
      const rock = [...engine.state.rocks.values()][0]!
      expect(rock.size).toBe(rockSize)
    }
  })
})

/** The only rock in sight, in the numbers an agent gets. */
function lookAtRock(state: GameState, spatialQueries: EngineInstance) {
  const inputs = encodeGameState(
    state,
    PLAYER_ID,
    undefined,
    undefined,
    undefined,
    spatialQueries
  )
  for (let cone = 0; cone < CONE_COUNT; cone++) {
    const base = GLOBAL_FEATURES + cone * FEATURES_PER_CONE
    const [proximity, bearing = 0, right = 0, ahead = 0] = inputs.slice(
      base,
      base + 4
    )
    if (proximity !== 0) return { bearing, right, ahead }
  }
  throw new Error('Expected a rock in sight')
}

describe('where a curriculum rock is, as the agent sees it', () => {
  const CONES: ConeIndex[] = [0, 1, 2, 3, 4, 5, 6, 7]

  it.each(CONES)('cone %i is that many eighths to the right', (coneIndex) => {
    const params = makeParams({ coneIndex, variant: 'direct-away' })
    const { engine } = createCurriculumGameState(params, 'cones', 33)
    const { bearing, right, ahead } = lookAtRock(engine.state, engine)

    const angle = (coneIndex * Math.PI) / 4
    expect(Math.cos(bearing * Math.PI - angle)).toBeCloseTo(1, 6)
    // It flies straight away from the ship.
    expect(Math.cos(Math.atan2(right, ahead) - angle)).toBeCloseTo(1, 6)
  })

  it.each([
    { variant: 'lateral-left' as const, side: -1 },
    { variant: 'lateral-right' as const, side: 1 },
  ])('$variant crosses the nose to that side', ({ variant, side }) => {
    const params = makeParams({ coneIndex: 0, variant })
    const { engine } = createCurriculumGameState(params, 'crossing', 33)
    const before = lookAtRock(engine.state, engine)
    engine.tick({}, 33)
    const after = lookAtRock(engine.state, engine)

    expect(before.bearing * side).toBeLessThan(0)
    expect(before.right * side).toBeGreaterThan(0)
    expect(after.bearing * side).toBeGreaterThan(before.bearing * side)
  })

  it('a shot from a ship that has not moved hits the rock ahead', () => {
    const { engine } = createCurriculumGameState(
      makeParams({ rockSize: 0 }),
      'shot',
      33
    )
    const fire = { left: false, right: false, thrust: false, fire: true }
    for (let i = 0; i < 60 && engine.state.rocks.size > 0; i++) {
      engine.tick({ [PLAYER_ID]: fire }, 33)
    }
    expect(engine.state.rocks.size).toBe(0)
    expect(engine.state.players.get(PLAYER_ID)?.score).toBeGreaterThan(0)
  })
})
