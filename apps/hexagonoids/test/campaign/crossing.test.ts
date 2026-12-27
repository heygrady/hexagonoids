import { createGame, worldOf } from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { createCrossing } from '../../src/components/hexagonoids/campaign/crossing'
import { createFrame } from '../../src/components/hexagonoids/frame/frame'

const FRAME = 16

function start() {
  const frame = createFrame(createGame({ seed: 'crossing' }), 1280, 720)
  const crossing = createCrossing(frame)
  /** Go on for so long. Returns the world as soon as the camera is above it. */
  const wait = (milliseconds: number) => {
    for (let time = 0; time < milliseconds; time += FRAME) {
      const there = crossing.move(FRAME)
      if (there !== undefined) return there
    }
    return undefined
  }
  return { ...frame, map: frame.map, crossing, wait }
}

it('leaves the old world first, and names the next one only then', () => {
  const { crossing, map, wait } = start()
  crossing.begin('ultima', 'World 3 of 10')
  expect(map.isOpen).toBe(true)
  wait(1000)
  expect(map).toMatchObject({ note: '', chosen: worldOf('home') })
  wait(500)
  expect(map).toMatchObject({
    note: 'World 3 of 10',
    chosen: worldOf('ultima'),
  })
  expect(crossing.isOn).toBe(true)
})

it('arrives once, after a few seconds', () => {
  const { crossing, wait } = start()
  crossing.begin('pale', '')
  expect(wait(3000)).toBeUndefined()
  expect(wait(1000)?.id).toBe('pale')
  expect(crossing.isOn).toBe(false)
  expect(wait(5000)).toBeUndefined()
})

it('goes nowhere when the player leaves on the way', () => {
  const { crossing, map, wait } = start()
  crossing.begin('pale', 'World 1 of 10')
  wait(2000)
  crossing.stop()
  expect(map.note).toBe('')
  expect(wait(5000)).toBeUndefined()
})
