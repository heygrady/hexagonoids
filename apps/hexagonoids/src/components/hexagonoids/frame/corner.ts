/** How far the pilots of the arena and of the overseer's world are, at the bottom right. */

import { HALF_SCREEN } from './hud'
import type { Pen } from './lines'

const HALF_WIDTH = (HALF_SCREEN * 16) / 9
/** How far the words are from the edges. */
const EDGE = 0.06 * HALF_SCREEN

/** The height of the capitals, and on a phone at least so many pixels. */
const SIZE = 0.06 * HALF_SCREEN
const SMALLEST = 7.5
/** These go by that height: from one line to the next, and what hangs below a line, as in a `g`. */
const PITCH = 1.733
const BELOW = 0.18

/** `height` is that of the screen, in pixels. */
export function drawCorner(
  pen: Pen,
  lines: readonly string[],
  height: number
): void {
  const size = Math.max(SIZE, (SMALLEST * 2 * HALF_SCREEN) / height)
  for (const [i, line] of lines.toReversed().entries()) {
    const bottom = -HALF_SCREEN + EDGE + (BELOW + i * PITCH) * size
    pen.words(line, HALF_WIDTH - EDGE, bottom, { size, opacity: 1 })
  }
}
