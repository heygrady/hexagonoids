import { createOpponentPilots, type Pilot } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { createHeroPilot } from '../../src/agents/createHeroPilot.js'
import { createNetworkPilot } from '../../src/agents/createNetworkPilot.js'
import type { StaticExecutor } from '../../src/agents/types.js'
import { WasmSimulation } from '../../src/native/wasmSimulation.js'

const presses = (outputs: number[]): StaticExecutor => {
  const forward = () => outputs
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}

const startGame = () => {
  const sim = WasmSimulation.create({ seed: 'arena', personId: 'player-1' })
  sim.startArena(2)
  return sim
}

const flyFor = (sim: WasmSimulation, ticks: number, pilot: () => Pilot) => {
  const pilots = createOpponentPilots(pilot)
  for (let i = 0; i < ticks; i++) sim.tick(pilots(sim.state), 33)
}

describe('createNetworkPilot', () => {
  it('flies the opponents of the arena', () => {
    const game = startGame()
    try {
      flyFor(game, 200, () => createNetworkPilot(presses([1, 0, 0, 1]), game))

      const ships = [...game.state.ships.values()].filter(
        (ship) => ship.playerId !== 'player-1'
      )
      expect(ships.length).toBeGreaterThan(0)
      for (const ship of ships) {
        expect(ship.angularVelocity.length()).toBeGreaterThan(0)
      }
    } finally {
      game.dispose()
    }
  })
})

describe('createHeroPilot', () => {
  it('takes the newest network with each new ship, and not before', () => {
    const game = startGame()
    try {
      const { state } = game
      let newest: StaticExecutor | undefined
      const standIn: Pilot = {
        fly: () => ({ thrust: true, fire: false, left: false, right: false }),
      }
      const pilot = createHeroPilot(() => newest, standIn, game)

      /** Which keys are down after a second of flying. */
      const flySecond = () => {
        let keys = pilot.fly(state, 'opponent-1')
        for (let i = 0; i < 30; i++) {
          keys = pilot.fly(state, 'opponent-1')
          game.tick({}, 33)
        }
        return keys
      }
      const untilNewShip = () => {
        for (
          let i = 0;
          i < 400 && state.players.get('opponent-1')?.shipId == null;
          i++
        ) {
          pilot.fly(state, 'opponent-1')
          game.tick({}, 33)
        }
      }

      untilNewShip()
      expect(flySecond()).toMatchObject({ thrust: true, left: false })
      newest = presses([0, 0, 1, 0])
      // Still the same ship.
      expect(flySecond()).toMatchObject({ thrust: true, left: false })
      if (state.players.get('opponent-1')?.alive) game.killPlayer('opponent-1')
      untilNewShip()
      expect(flySecond()).toMatchObject({ thrust: false, left: true })
    } finally {
      game.dispose()
    }
  })
})
