/** The score and the lives that are left. They hang under the camera and move with it. */

import type { PlayerState } from '@heygrady/hexagonoids-engine'

import { CAMERA_RADIUS, PLAYER_STARTING_LIVES, SHIP_SCALE } from '../constants'
import { NUDGE } from '../render/camera'
import { addInstance, type Lists, type Rotation } from '../render/instances'
import { DIGITS } from '../render/shapes'
import { SHIP_SHAPES } from '../ship/shipShapes'

const HEIGHT = CAMERA_RADIUS - 1.5

/** Right on the screen is -x, so the score starts at the left and grows to the right. */
const SCORE = { x: 1.03, z: NUDGE - 0.45, scale: 0.1 }

const LIFE_SCALE = SHIP_SCALE * 0.5
const LIFE = {
  x: 1.05,
  z: NUDGE - 0.35,
  gap: 0.02,
  /** From wing to wing. */
  width:
    Math.max(...SHIP_SHAPES.player.outline.map(([, y]) => y)) * 2 * LIFE_SCALE,
}

export function addScore(
  { digits, ships }: Lists,
  { score, lives }: Pick<PlayerState, 'score' | 'lives'>,
  camera: Rotation
): void {
  let { x } = SCORE
  for (const digit of String(score)) {
    const [list, glyph] = [digits[Number(digit)], DIGITS[Number(digit)]]
    if (list === undefined || glyph === undefined) continue
    addInstance(list, camera, x, HEIGHT, SCORE.z, 0, SCORE.scale)
    x -= glyph.advance * SCORE.scale
  }

  const { width, gap, z } = LIFE
  for (let i = 0; i < Math.min(lives, PLAYER_STARTING_LIVES); i++) {
    const left = LIFE.x - width / 2 - (width + gap) * i
    const ship = ships.player.whole
    addInstance(ship, camera, left, HEIGHT, z, Math.PI / 2, LIFE_SCALE)
  }
}
