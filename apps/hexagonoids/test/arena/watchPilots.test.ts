import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { expect, it } from 'vite-plus/test'

import { CRASH_MS } from '../../src/components/hexagonoids/arena/roundFlow'
import { createWatch } from '../../src/components/hexagonoids/arena/watchPilots'

const ME = 'player-1'

it('watches the best pilot until that one is lost too, and then the next', () => {
  const sim = WasmSimulation.create({ seed: 'watch', personId: ME })
  const { state } = sim
  sim.startArena(3, 0)
  sim.handle.clearRocks()
  sim.syncState()
  for (let ms = 0; ms < 6000; ms += 16) {
    sim.handle.clearRocks()
    sim.tick({}, 16)
  }
  const player = (id: string) => {
    const found = state.players.get(id)
    if (found === undefined) throw new Error(`No ${id}`)
    return found
  }
  for (const [i, score] of [500, 900, 100].entries()) {
    sim.handle.setPlayerScore(i + 1, score)
  }
  sim.syncState()
  const watch = createWatch()
  const watched = () => watch(state)?.playerId
  expect(watched()).toBeUndefined()

  sim.setPlayerLives(ME, 0)
  sim.killPlayer(ME)
  expect(watched()).toBeUndefined()
  state.now += CRASH_MS - 1
  expect(watched()).toBeUndefined()
  state.now += 1
  expect(watched()).toBe('opponent-2')

  // It stays there, whoever comes and goes.
  sim.handle.setPlayerScore(1, 5000)
  sim.syncState()
  sim.handle.clearRocks()
  sim.tick({}, 5000)
  expect(watched()).toBe('opponent-2')

  // The camera stays with the wreck for a moment.
  const ship2 = player('opponent-2').shipId
  if (ship2 !== null) sim.handle.destroyShip(Number(ship2))
  sim.syncState()
  player('opponent-2').alive = false
  player('opponent-2').shipId = null
  player('opponent-2').diedAt = state.now
  state.now += CRASH_MS - 1
  expect(watched()).toBeUndefined()
  state.now += 1
  expect(watched()).toBe('opponent-1')

  // Nobody flies. The next one that comes in is the one to watch.
  for (const id of ['opponent-1', 'opponent-3']) sim.killPlayer(id)
  state.now += CRASH_MS * 2
  expect(watched()).toBeUndefined()

  sim.handle.startNextRound(0, { x: 0, y: 1, z: 0 })
  sim.syncState()
  expect(watched()).toBeUndefined()
  sim.dispose()
})

it('in Watch mode immediately follows the highest-scoring pilot and switches after crash delay', () => {
  const sim = WasmSimulation.create({ seed: 'watch-overseer', personId: ME })
  const { state } = sim
  sim.handle.startOverseer(0, 3)
  sim.handle.clearRocks()
  sim.syncState()
  for (let ms = 0; ms < 6000; ms += 16) {
    sim.handle.clearRocks()
    sim.tick({}, 16)
  }
  const player = (id: string) => {
    const found = state.players.get(id)
    if (found === undefined) throw new Error(`No ${id}`)
    return found
  }
  for (const [i, score] of [400, 1200, 800].entries()) {
    sim.handle.setPlayerScore(i + 1, score)
  }
  sim.syncState()

  const watch = createWatch()
  const watched = () => watch(state)?.playerId
  expect(watched()).toBe('opponent-2')

  // Stays on the same pilot even when another overtakes it.
  sim.handle.setPlayerScore(1, 3000)
  sim.syncState()
  sim.handle.clearRocks()
  sim.tick({}, 5000)
  expect(watched()).toBe('opponent-2')

  // After crash, waits CRASH_MS on the wreck before switching to the new leader.
  const ship2 = player('opponent-2').shipId
  if (ship2 !== null) sim.handle.destroyShip(Number(ship2))
  sim.syncState()
  player('opponent-2').alive = false
  player('opponent-2').shipId = null
  player('opponent-2').diedAt = state.now
  state.now += CRASH_MS - 1
  expect(watched()).toBeUndefined()
  state.now += 1
  expect(watched()).toBe('opponent-1')
  sim.dispose()
})
