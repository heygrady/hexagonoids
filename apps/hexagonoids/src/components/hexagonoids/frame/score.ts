/** The score and the lives that are left. They hang under the camera and move with it. */

import {
  type PlayerState,
  Quaternion,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import { PLAYER_STARTING_LIVES, SHIP_SCALE } from '../constants'
import { type CameraPlace, nudgeAt } from '../render/camera'
import { addInstance, type Lists } from '../render/instances'
import { DIGITS } from '../render/shapes'
import { SHIP_SHAPES } from '../ship/shipShapes'

const BELOW_CAMERA = 1.5

/** Right on the screen is -x, so the score starts at the left and grows to the right. */
const SCORE = { x: 1.03, z: -0.45, scale: 0.1 }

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
  { rotation, distance, tilt }: CameraPlace
): void {
  // Where the camera is, for something that is turned just like it.
  const back = new Quaternion(-tilt.x, -tilt.y, -tilt.z, tilt.w)
  const eye = new Vector3(
    0,
    distance,
    nudgeAt(distance)
  ).applyRotationQuaternion(back)
  const turned = rotation.multiply(tilt)
  const height = eye.y - BELOW_CAMERA

  let x = eye.x + SCORE.x
  const scoreZ = eye.z + SCORE.z
  for (const digit of String(score)) {
    const [list, glyph] = [digits[Number(digit)], DIGITS[Number(digit)]]
    if (list === undefined || glyph === undefined) continue
    addInstance(list, turned, x, height, scoreZ, 0, SCORE.scale)
    x -= glyph.advance * SCORE.scale
  }

  const { width, gap } = LIFE
  const z = eye.z + LIFE.z
  for (let i = 0; i < Math.min(lives, PLAYER_STARTING_LIVES); i++) {
    const left = eye.x + LIFE.x - width / 2 - (width + gap) * i
    const ship = ships.player.whole
    addInstance(ship, turned, left, height, z, Math.PI / 2, LIFE_SCALE)
  }
}
