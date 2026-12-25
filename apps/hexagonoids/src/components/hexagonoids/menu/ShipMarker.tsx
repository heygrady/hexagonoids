import type { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { Component } from 'solid-js'

import { SHIP_HOLE_POLYGON, SHIP_POLYGON } from '../ship/createShipPolygon'

const outline = (points: Vector2[]) =>
  `M${points.map(({ x, y }) => `${x} ${y}`).join('L')}Z`

const SHIP_PATH = outline(SHIP_POLYGON) + outline(SHIP_HOLE_POLYGON)

/** The player's ship, pointing at the row that a key would pick. */
export const ShipMarker: Component = () => (
  <svg class="game-menu-marker" aria-hidden="true" viewBox="-40 -32 96 64">
    <path d={SHIP_PATH} />
  </svg>
)
