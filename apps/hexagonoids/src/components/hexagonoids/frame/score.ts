/** The score and the lives that are left. They hang under the camera and move with it. */

import type { PlayerState } from '@heygrady/hexagonoids-engine'

import { PLAYER_STARTING_LIVES, SHIP_SCALE } from '../constants'
import { addInstance, type Lists } from '../render/instances'
import { DIGITS } from '../render/shapes'
import { SHIP_SHAPES } from '../ship/shipShapes'
import { type Hud, SCORE_SIZE } from './hud'

/** Right on the screen is -x, so the score starts at the left and grows to the right. */
export const SCORE = { x: 1.03, z: -0.45 }

const LIFE_SCALE = SHIP_SCALE * 0.5
const LIFE = {
  x: 1.05,
  z: -0.35,
  gap: 0.02,
  /** From wing to wing. */
  width:
    Math.max(...SHIP_SHAPES.player.outline.map(([, y]) => y)) * 2 * LIFE_SCALE,
}

export function addScore(
  { digits, ships }: Lists,
  { score, lives }: Pick<PlayerState, 'score' | 'lives'>,
  { turned, middle }: Hud
): void {
  let x = middle.x + SCORE.x
  for (const digit of String(score)) {
    const [list, glyph] = [digits[Number(digit)], DIGITS[Number(digit)]]
    if (list === undefined || glyph === undefined) continue
    const z = middle.z + SCORE.z
    addInstance(list, turned, x, middle.y, z, 0, SCORE_SIZE)
    x -= glyph.advance * SCORE_SIZE
  }

  const { width, gap } = LIFE
  const z = middle.z + LIFE.z
  for (let i = 0; i < Math.min(lives, PLAYER_STARTING_LIVES); i++) {
    const left = middle.x + LIFE.x - width / 2 - (width + gap) * i
    const ship = ships.player.whole
    addInstance(ship, turned, left, middle.y, z, Math.PI / 2, LIFE_SCALE)
  }
}
