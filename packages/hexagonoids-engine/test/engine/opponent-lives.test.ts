import { describe, expect, it } from 'vite-plus/test'
import {
  createGame,
  killPlayer,
  scorePlayer,
  startArena,
} from '../../src/index.js'
import { createTestRng } from '../helpers/createTestRng.js'

describe('opponentLives', () => {
  it.each([1, 2, 3, 4])(
    'resets opponent score after exactly %d death(s)',
    (livesPerTurn) => {
      const engine = createGame({ seed: `opp-lives-${livesPerTurn}` })
      const rng = createTestRng()
      engine.state.opponentLives = livesPerTurn
      startArena(engine.state, 'p1', 1, rng, 0)

      const opp = [...engine.state.players.values()].find((p) => p.opponent)
      expect(opp).toBeDefined()
      if (!opp) return
      expect(opp.lives).toBe(livesPerTurn - 1)

      scorePlayer(engine.state, opp.id, 1000)

      for (let death = 1; death < livesPerTurn; death++) {
        killPlayer(engine.state, opp.id)
        expect(opp.score).toBe(1000)
        expect(opp.lives).toBe(livesPerTurn - 1 - death)
      }

      // Final death of the turn resets score and refills spare lives.
      killPlayer(engine.state, opp.id)
      expect(opp.score).toBe(0)
      expect(opp.lives).toBe(livesPerTurn - 1)
    }
  )
})
