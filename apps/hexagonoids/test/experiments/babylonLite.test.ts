/** EXPERIMENT, to be removed with `src/experiments/babylon-lite`. */

import { describe, expect, it } from 'vite-plus/test'

import { createLists } from '../../src/components/hexagonoids/render/instances'
import { createFrame } from '../../src/experiments/babylon-lite/game'

describe('Babylon Lite experiment', () => {
  it('works out a whole game of pictures without a graphics card', () => {
    const frame = createFrame(1280, 720)
    const lists = createLists()
    const { shapes, digits, cells } = lists

    frame.restart()
    for (let i = 0; i < 1200; i++) {
      // The last ship blinks when it is new, and then there is no ship to count.
      const [player] = frame.state.players.values()
      if (player === undefined || player.lives === 0) frame.restart()
      const inputs = {
        left: i % 90 < 20,
        right: false,
        thrust: i % 60 < 30,
        fire: true,
      }
      frame.step(inputs, 1000 / 60)
      frame.write(lists)
      for (const list of [...Object.values(shapes), ...digits, cells]) {
        const used = list.matrices.subarray(0, list.count * 16)
        expect(used.every(Number.isFinite)).toBe(true)
      }
      // The ship and the lives that are left, or the pieces of a ship.
      expect(shapes.ship.count + shapes.segment0.count).toBeGreaterThan(0)
      expect(cells.count).toBeGreaterThan(0)
    }
    expect(frame.state.players.size).toBe(1)
  })
})
