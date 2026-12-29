import type { Inputs, StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import { createNeatAgent, neatAgent } from '../../src/agents/neatAgent.js'
import type { AgentContext } from '../../src/agents/types.js'
import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { WasmSimulation } from '../../src/native/wasmSimulation.js'

const PLAYER_ID = 'player-1'

function setupGame(seed: string) {
  const sim = WasmSimulation.create({ seed, personId: PLAYER_ID })
  sim.handle.setRockSupply(false)
  sim.startPlayer(PLAYER_ID)
  return { state: sim.state, engine: sim }
}

function createFixedRng(value = 0.5) {
  return {
    ...createRNG('test'),
    gen: () => value,
    genBool: () => value >= 0.5,
  }
}

function createCapturingExecutor(
  onForward: (inputs: number[]) => void
): StaticExecutor {
  const forward = (inputs: Inputs) => {
    onForward(Array.from(inputs))
    return [0, 0, 0, 0]
  }
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}

describe('neatAgent', () => {
  it('gives its network what a ship sees', () => {
    const { state, engine } = setupGame('sees')
    const [ship] = state.ships.values()
    if (ship == null) throw new Error('Expected a ship')
    const inputs: number[] = []
    const context: AgentContext = {
      rng: createFixedRng(),
      memory: {},
      executor: createCapturingExecutor((seen) => {
        inputs.push(...seen)
      }),
    }
    engine.spawnRockAt({ x: ship.x, y: ship.y, z: ship.z }, 2)

    neatAgent(state, PLAYER_ID, context)

    expect(inputs).toEqual(encodeGameState(state, PLAYER_ID))
    expect(inputs.some((value) => value !== 0)).toBe(true)
    engine.dispose()
  })

  it('decides every 33 ms engine tick and applies keys immediately with zero lag', () => {
    const { state, engine } = setupGame('responsive-hands')
    let looks = 0
    const forward = () => {
      looks++
      // From the second look on it wants to fire.
      return [0, looks > 1 ? 1 : 0, 0, 0]
    }
    const context: AgentContext = {
      rng: createFixedRng(),
      memory: {},
      executor: { forward, forwardBatch: (batch) => batch.map(forward) },
    }
    const agent = createNeatAgent()
    const fire: boolean[] = []
    for (let i = 0; i < 30; i++) {
      const keys = agent(state, PLAYER_ID, context)
      fire.push(keys.fire)
      engine.tick({ [PLAYER_ID]: keys }, 33)
    }
    expect(looks).toBe(30)
    // The second look is at step 1, and it presses immediately.
    expect(fire.indexOf(true)).toBe(1)
    engine.dispose()
  })

  it('lets go of the keys when it gets a new ship', () => {
    const { state, engine } = setupGame('new-ship')
    const forward = () => [1, 1, 1, 0]
    const context: AgentContext = {
      rng: createFixedRng(),
      memory: {},
      executor: { forward, forwardBatch: (batch) => batch.map(forward) },
    }
    const agent = createNeatAgent()
    for (let i = 0; i < 6; i++) {
      engine.tick({ [PLAYER_ID]: agent(state, PLAYER_ID, context) }, 33)
    }
    expect(agent(state, PLAYER_ID, context).thrust).toBe(true)

    const player = state.players.get(PLAYER_ID)
    if (player == null) throw new Error('Expected a player')
    player.shipId = null
    expect(agent(state, PLAYER_ID, context).thrust).toBe(false)
    engine.dispose()
  })

  it('waits between two shots when its hands need a pause', () => {
    const shots = (shotPause: number) => {
      const { state, engine } = setupGame('pause')
      const forward = () => [0, 1, 0, 0]
      const agent = createNeatAgent({ shotPause, aimError: 0 })
      const context: AgentContext = {
        rng: createFixedRng(),
        memory: {},
        executor: { forward, forwardBatch: (batch) => batch.map(forward) },
      }
      const firedAt = new Set<number>()
      for (let i = 0; i < 100; i++) {
        engine.tick({ [PLAYER_ID]: agent(state, PLAYER_ID, context) }, 33)
        for (const ship of state.ships.values()) {
          if (ship.firedAt != null) firedAt.add(ship.firedAt)
        }
      }
      engine.dispose()
      return firedAt.size
    }
    // 3.3 seconds. Burst Reserve runs fixed 150 ms spray above 75%, then tiered bursts with pauses.
    expect(shots(0)).toBeGreaterThanOrEqual(12)
    expect(shots(580)).toBe(6)
  })

  it('fires directly using the engine Burst Reserve without artificial gun heat', () => {
    const { state, engine } = setupGame('burst-reserve-hands')
    engine.handle.setMeteredFire(true)
    engine.syncState()
    const forward = () => [0, 1, 0, 0]
    const agent = createNeatAgent()
    const context: AgentContext = {
      rng: createFixedRng(),
      memory: {},
      executor: { forward, forwardBatch: (batch) => batch.map(forward) },
    }
    const firedAt: number[] = []
    let lastFiredAt: number | null = null
    // ~8 seconds of holding the trigger down: 18 shots drain the reserve across all burst tiers, then 750ms empty shots continue.
    for (let i = 0; i < 240; i++) {
      engine.tick({ [PLAYER_ID]: agent(state, PLAYER_ID, context) }, 33)
      for (const ship of state.ships.values()) {
        if (ship.firedAt != null && ship.firedAt !== lastFiredAt) {
          lastFiredAt = ship.firedAt
          firedAt.push(ship.firedAt)
        }
      }
    }
    expect(firedAt.length).toBeGreaterThanOrEqual(15)
    expect(state.players.get(PLAYER_ID)?.burst).toBe(0)
    engine.dispose()
  })

  it('throttles decision cadence when a custom decisionPeriod is provided', () => {
    const run = (decisionPeriod?: number) => {
      const { state, engine } = setupGame('decision-period')
      let calls = 0
      const forward = () => {
        calls++
        return [0, 0, 0, 0]
      }
      const agent = createNeatAgent({
        shotPause: 0,
        aimError: 0,
        ...(decisionPeriod !== undefined && { decisionPeriod }),
      })
      const context: AgentContext = {
        rng: createFixedRng(),
        memory: {},
        executor: { forward, forwardBatch: (batch) => batch.map(forward) },
      }
      // 300 ms at 15 ms steps
      for (let t = 0; t <= 300; t += 15) {
        state.now = t
        agent(state, PLAYER_ID, context)
      }
      engine.dispose()
      return calls
    }

    // Default 30 ms -> 11 decisions in [0..300]; 75 ms -> 5 decisions in [0..300]
    expect(run()).toBe(11)
    expect(run(75)).toBe(5)
  })
})
