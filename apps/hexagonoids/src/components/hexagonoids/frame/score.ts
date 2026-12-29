/** The player's score, burst reserve meter, and the lives that are left. */

import type { PlayerState } from '@heygrady/hexagonoids-engine'

import { PLAYER_STARTING_LIVES, SHIP_SCALE } from '../constants'
import { CAPITAL, FONT_SIZE } from '../hud/glyphs'
import { SHIP_SHAPES } from '../ship/shipShapes'
import { SCORE_SIZE } from './hud'
import { type Pen, SHIP_HEIGHT } from './lines'

/** Where the score starts, the line that it stands on, and how high its digits are. */
export const SCORE = {
  left: -1.03,
  bottom: 0.45,
  size: (SCORE_SIZE * CAPITAL) / FONT_SIZE,
}

/** Horizontal burst reserve meter positioned between the score digits and the lives. */
export const BURST_BAR = {
  x: SCORE.left,
  y: SCORE.bottom - 0.044,
  width: SCORE.size * 3.4,
  height: SCORE.size * 0.22,
  border: 0.0025,
  tick: 0.0018,
  pad: 0.0025,
}

const BURST_TIERS = [0.2, 0.4, 0.6] as const

/** The ships below it are half as large as in flight. */
const LIFE_SCALE = SHIP_SCALE * 0.5
const WINGSPAN =
  Math.max(...SHIP_SHAPES.player.outline.map(([, y]) => y)) * 2 * LIFE_SCALE
/** The middle of the first one, and how far it is to the next. */
const LIVES = { x: -1.05 + WINGSPAN / 2, y: 0.35, pitch: WINGSPAN + 0.02 }
const LIVES_WITH_BURST_Y = 0.33

/** The lines are not made thicker on a small screen. */
const STYLE = { opacity: 1, bold: 0 }

function drawBurstBar(pen: Pen, burst: number): void {
  const { x, y, width, height, border, tick, pad } = BURST_BAR
  const clamped = Math.max(0, Math.min(1, burst))

  // Crisp rectangular outline frame
  pen.rect(x, y, width, border, 0.9)
  pen.rect(x, y + height - border, width, border, 0.9)
  pen.rect(x, y, border, height, 0.9)
  pen.rect(x + width - border, y, border, height, 0.9)

  // Subtle vertical tick marks at 25%, 50%, 75%
  for (const frac of BURST_TIERS) {
    pen.rect(
      x + width * frac - tick / 2,
      y + border,
      tick,
      height - border * 2,
      0.4
    )
  }

  // Solid bright inner fill bar proportional to burst reserve
  const innerX = x + border + pad
  const innerY = y + border + pad
  const innerW = width - (border + pad) * 2
  const innerH = height - (border + pad) * 2
  const fillW = innerW * clamped
  if (fillW > 0) {
    pen.rect(innerX, innerY, fillW, innerH, clamped > 0.25 ? 1 : 0.75)
  }
}

export function drawScore(
  pen: Pen,
  { score, lives, burst }: Pick<PlayerState, 'score' | 'lives' | 'burst'>,
  showBurst = true
): void {
  const { left, bottom, size } = SCORE
  pen.wordsFrom(String(score), left, bottom, { ...STYLE, size })
  if (showBurst) drawBurstBar(pen, burst)
  const livesY = showBurst ? LIVES_WITH_BURST_Y : LIVES.y
  const ship = { ...STYLE, size: LIFE_SCALE * SHIP_HEIGHT, isUpright: true }
  for (let i = 0; i < Math.min(lives, PLAYER_STARTING_LIVES); i++) {
    pen.ship('player', LIVES.x + LIVES.pitch * i, livesY, ship)
  }
}
