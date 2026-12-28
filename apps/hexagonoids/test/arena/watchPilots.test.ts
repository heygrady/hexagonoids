import {
  createGame,
  destroyShip,
  killPlayer,
  startArena,
  startNextRound,
  startOverseer,
} from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { CRASH_MS } from '../../src/components/hexagonoids/arena/roundFlow'
import { createWatch } from '../../src/components/hexagonoids/arena/watchPilots'

const ME = 'player-1'

it('watches the best pilot until that one is lost too, and then the next', () => {
  const engine = createGame({ seed: 'watch' })
  const { state } = engine
  startArena(state, ME, 3, engine.rng)
  for (let ms = 0; ms < 6000; ms += 16) {
    engine.tick({}, 16, { verifyCollision: () => false })
  }
  const player = (id: string) => {
    const found = state.players.get(id)
    if (found === undefined) throw new Error(`No ${id}`)
    return found
  }
  for (const [i, score] of [500, 900, 100].entries()) {
    player(`opponent-${i + 1}`).score = score
  }
  const watch = createWatch()
  const watched = () => watch(state)?.playerId
  expect(watched()).toBeUndefined()

  player(ME).lives = 0
  killPlayer(state, ME)
  expect(watched()).toBeUndefined()
  state.now += CRASH_MS - 1
  expect(watched()).toBeUndefined()
  state.now += 1
  expect(watched()).toBe('opponent-2')

  // It stays there, whoever comes and goes.
  player('opponent-1').score = 5000
  state.now += 5000
  expect(watched()).toBe('opponent-2')

  // The camera stays with the wreck for a moment.
  destroyShip(state, player('opponent-2').shipId ?? '')
  player('opponent-2').alive = false
  state.now += CRASH_MS - 1
  expect(watched()).toBeUndefined()
  state.now += 1
  expect(watched()).toBe('opponent-1')

  // Nobody flies. The next one that comes in is the one to watch.
  for (const id of ['opponent-1', 'opponent-3']) killPlayer(state, id)
  state.now += CRASH_MS * 2
  expect(watched()).toBeUndefined()

  startNextRound(state, ME, { x: 0, y: 1, z: 0 }, engine.rng)
  expect(watched()).toBeUndefined()
})

it('in Watch mode immediately follows the highest-scoring pilot and switches after crash delay', () => {
  const engine = createGame({ seed: 'watch-overseer' })
  const { state } = engine
  startOverseer(state, ME, 3, engine.rng)
  for (let ms = 0; ms < 6000; ms += 16) {
    engine.tick({}, 16, { verifyCollision: () => false })
  }
  const player = (id: string) => {
    const found = state.players.get(id)
    if (found === undefined) throw new Error(`No ${id}`)
    return found
  }
  player('opponent-1').score = 400
  player('opponent-2').score = 1200
  player('opponent-3').score = 800

  const watch = createWatch()
  const watched = () => watch(state)?.playerId
  expect(watched()).toBe('opponent-2')

  // Stays on the same pilot even when another overtakes it.
  player('opponent-1').score = 3000
  state.now += 5000
  expect(watched()).toBe('opponent-2')

  // After crash, waits CRASH_MS on the wreck before switching to the new leader.
  destroyShip(state, player('opponent-2').shipId ?? '')
  player('opponent-2').alive = false
  state.now += CRASH_MS - 1
  expect(watched()).toBeUndefined()
  state.now += 1
  expect(watched()).toBe('opponent-1')
})
