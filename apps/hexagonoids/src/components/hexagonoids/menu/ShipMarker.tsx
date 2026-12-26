import type { Component } from 'solid-js'

import { ShipOutline } from '../ship/ShipOutline'

/** The player's ship, pointing at the row that a key would pick. */
export const ShipMarker: Component = () => (
  <span class="game-menu-marker">
    <ShipOutline look="player" />
  </span>
)
