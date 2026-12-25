import { expect, it } from 'vite-plus/test'
import { createGameTimer } from '../../src/components/hexagonoids/engine/gameTimer'

it('counts game time, and nothing while the clock stands still', () => {
  let now = 100
  const timePassed = createGameTimer(() => now)
  now = 116
  expect(timePassed()).toBe(16)
  expect(timePassed()).toBe(0)

  // A new game set the clock back.
  now = 0
  expect(timePassed()).toBe(0)
  now = 16
  expect(timePassed()).toBe(16)
})
