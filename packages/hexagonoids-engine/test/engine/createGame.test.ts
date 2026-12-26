import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { createGame, spawnRock, startPlayer } from '../../src/index.js'
import { pointFromLatLng } from '../helpers/points.js'

const PLACE = pointFromLatLng(0, 0)

describe('createGame', () => {
  it('finds what has just been added', () => {
    const game = createGame({ seed: 'index' })
    expect(game.queryRocksNear(PLACE, 1)).toHaveLength(0)
    game.mutate((state) => spawnRock(state, PLACE, 2, game.rng))
    expect(game.queryRocksNear(PLACE, 1)).toHaveLength(1)
  })

  describe('hooks', () => {
    const own = { verifyCollision: vi.fn(() => false) }
    const other = { verifyCollision: vi.fn(() => false) }
    beforeEach(() => vi.clearAllMocks())

    /** A game with a rock on top of the ship. */
    const withCrash = () => {
      const game = createGame({ seed: 'hooks', hooks: own })
      game.mutate((state) => {
        startPlayer(state, 'p', game.rng)
        for (const ship of state.ships.values()) {
          spawnRock(state, ship, 2, game.rng)
        }
      })
      return game
    }

    it('asks the hooks of the game', () => {
      withCrash().tick({}, 0)
      expect(own.verifyCollision).toHaveBeenCalledOnce()
    })

    it('asks only the hooks of the tick when it gets some', () => {
      withCrash().tick({}, 0, other)
      expect(other.verifyCollision).toHaveBeenCalledOnce()
      expect(own.verifyCollision).not.toHaveBeenCalled()
    })
  })

  describe('reseed', () => {
    const play = (game: ReturnType<typeof createGame>) => {
      for (let i = 0; i < 300; i++) {
        game.tick(
          { p: { left: false, right: true, thrust: true, fire: true } },
          16
        )
      }
      const { now, players, rocks, ships } = game.state
      return JSON.stringify([now, ...players, ...rocks, ...ships])
    }

    it('plays the same game again, whatever came before', () => {
      const game = createGame({ seed: 'first' })
      game.reseed('again', 'p')
      const first = play(game)
      game.reseed('other', 'p')
      expect(play(game)).not.toBe(first)
      game.reseed('again', 'p')
      expect(play(game)).toBe(first)
    })

    it('leaves nothing of the old game', () => {
      const game = createGame({ seed: 'old' })
      game.mutate((state) => spawnRock(state, PLACE, 2, game.rng))
      game.tick({}, 16)
      expect(game.queryRocksNear(PLACE, 1)).toHaveLength(1)
      const { rng } = game
      game.reseed('new', 'p')

      expect(game.rng).not.toBe(rng)
      expect(game.state.now).toBe(0)
      expect(game.state.rocks.size).toBe(0)
      expect(game.queryRocksNear(PLACE, 1)).toHaveLength(0)
      expect([...game.state.players.keys()]).toEqual(['p'])
    })
  })
})
