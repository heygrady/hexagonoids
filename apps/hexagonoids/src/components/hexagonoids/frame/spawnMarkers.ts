/** What spawn debug marks in red: where the player and the first rocks appeared, and where rocks come in. */

import {
  type GameState,
  pointAround,
  ROCK_RANGE,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID, RADIUS } from '../constants'
import { cellMatrices } from '../render/shapes'
import { cellAt } from './cells'

const RESOLUTION = 3
/** A little above the ground, so that lit cells do not cover them. */
const HEIGHT = 0.06
/** How many places to mark on the circle where rocks come in. */
const BORDER_PLACES = 64

/** The triangles to draw, one array for each cell. */
export function spawnMarkers({ players, ships, rocks }: GameState) {
  const ship = ships.get(players.get(DEFAULT_PLAYER_ID)?.shipId ?? '')
  if (ship === undefined) return []
  const border = Array.from({ length: BORDER_PLACES }, (_, i) =>
    pointAround(ship, (i / BORDER_PLACES) * Math.PI * 2, ROCK_RANGE)
  )
  const cells = [ship, ...rocks.values(), ...border].map((point) =>
    cellAt(point, RESOLUTION)
  )
  return [...new Set(cells)].map((cell) => cellMatrices(cell, RADIUS + HEIGHT))
}
