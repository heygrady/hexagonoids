import {
  createGame,
  spawnRock,
  startPlayer,
} from '@heygrady/hexagonoids-engine'
import type { Inputs, StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'
import { createNeatAgent, neatAgent } from '../../src/agents/neatAgent.js'
import type { AgentContext } from '../../src/agents/types.js'
import { encodeGameState } from '../../src/encoding/encodeGameState.js'

const PLAYER_ID = 'player-1'

function setupGame(seed: string) {
  const engine = createGame({ seed })
  const { state, rng } = engine
  startPlayer(state, PLAYER_ID, rng)
  return { state, engine }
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
    const { state } = setupGame('sees')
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
    spawnRock(state, { x: ship.x, y: ship.y, z: ship.z }, 2, createFixedRng())

    neatAgent(state, PLAYER_ID, context)

    expect(inputs).toEqual(encodeGameState(state, PLAYER_ID))
    expect(inputs.some((value) => value !== 0)).toBe(true)
  })

  it('decides ten times a second, and its keys follow one decision later', () => {
    const { state, engine } = setupGame('slow-hands')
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
    expect(looks).toBe(10)
    // The second look is at step 3, and the third one presses.
    expect(fire.indexOf(true)).toBe(6)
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
      return firedAt.size
    }
    // 3.3 seconds. The gun alone needs 150 ms.
    expect(shots(0)).toBeGreaterThan(18)
    expect(shots(580)).toBe(6)
  })

  it('fires in controlled bursts and pauses while cooling down after overheat', () => {
    const { state, engine } = setupGame('burst-heat')
    const forward = () => [0, 1, 0, 0]
    const agent = createNeatAgent()
    const context: AgentContext = {
      rng: createFixedRng(),
      memory: {},
      executor: { forward, forwardBatch: (batch) => batch.map(forward) },
    }
    const firedAt: number[] = []
    let lastFiredAt: number | null = null
    // 5 seconds of holding the trigger down.
    for (let i = 0; i < 152; i++) {
      engine.tick({ [PLAYER_ID]: agent(state, PLAYER_ID, context) }, 33)
      for (const ship of state.ships.values()) {
        if (ship.firedAt != null && ship.firedAt !== lastFiredAt) {
          lastFiredAt = ship.firedAt
          firedAt.push(ship.firedAt)
        }
      }
    }
    // Should fire a quick 3-shot burst, then pause > 1.2s to cool before the next burst.
    expect(firedAt.length).toBeGreaterThanOrEqual(5)
    expect(firedAt.length).toBeLessThanOrEqual(9)
    const gaps = firedAt.slice(1).map((t, i) => t - (firedAt[i] ?? 0))
    const shortGaps = gaps.filter((g) => g < 500)
    const coolGaps = gaps.filter((g) => g >= 1200)
    expect(shortGaps.length).toBeGreaterThanOrEqual(2)
    expect(coolGaps.length).toBeGreaterThanOrEqual(1)
  })
})
