import { expect, it } from 'vite-plus/test'

import { isEnoughInView } from '../../src/components/hexagonoids/canvas/isEnoughInView'

it.each([
  ['the whole canvas', 700, 700, 900, true],
  ['60% of it', 420, 700, 900, true],
  ['half of it', 350, 700, 900, false],
  ['nothing', 0, 700, 900, false],
  ['a part that fills a low window', 300, 700, 300, true],
  ['a part that fills half of a low window', 150, 700, 300, false],
])('%s', (_, seen, canvasHeight, windowHeight, expected) => {
  const entry = {
    intersectionRatio: seen / canvasHeight,
    intersectionRect: new DOMRect(0, 0, 1000, seen),
    rootBounds: new DOMRect(0, 0, 1000, windowHeight),
  }
  expect(isEnoughInView(entry)).toBe(expected)
})
