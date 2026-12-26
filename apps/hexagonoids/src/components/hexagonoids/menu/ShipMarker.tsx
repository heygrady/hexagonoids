import type { Component } from 'solid-js'

import { SHIP_SHAPES } from '../ship/shipShapes'
import type { Outline } from '../types'

const toPath = (corners: Outline) =>
  `M${corners.map(([x, y]) => `${x} ${y}`).join('L')}Z`

const { outline, holes } = SHIP_SHAPES.player
const SHIP_PATH = [outline, ...holes].map(toPath).join('')

/** The player's ship, pointing at the row that a key would pick. */
export const ShipMarker: Component = () => (
  <svg class="game-menu-marker" aria-hidden="true" viewBox="-40 -32 96 64">
    <path d={SHIP_PATH} />
  </svg>
)
