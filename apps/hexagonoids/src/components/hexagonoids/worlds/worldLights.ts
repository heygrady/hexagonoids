/**
 * The light of each world. The lamps are the same everywhere, and hang in the same places as on Home. The ground, the ships and the
 * rocks are grey and white everywhere, and only the light gives them a colour. So a world is nothing but two colours.
 *
 * What makes Home look the way it does: two strong colours, far apart but not opposite, with a clear third one where they
 * meet. So one always sees where on the globe one is. The other worlds do the same with colours of their own.
 */

import type { WorldId } from '@heygrady/hexagonoids-engine'

export type LightColor = readonly [red: number, green: number, blue: number]

export interface WorldLight {
  /** Over the north pole and over the south pole. In between it is a mixture. */
  readonly north: LightColor
  readonly south: LightColor
  /** How strong all lamps are. Home has 1. */
  readonly brightness: number
}

export const WORLD_LIGHTS: Record<WorldId, WorldLight> = {
  /** Ice, and a rose stain. */
  ultima: { north: [0.5, 0.85, 1], south: [1, 0.2, 0.5], brightness: 0.95 },
  /** Silver, and dusk. It is the calmest one. */
  pale: { north: [0.55, 0.95, 1], south: [0.6, 0.35, 1], brightness: 0.95 },
  /** Sulphur, and lava. */
  brim: { north: [0.7, 1, 0], south: [1, 0.05, 0.15], brightness: 1 },
  /** The sun that is so near, and the shade. */
  cinder: { north: [1, 0.74, 0.05], south: [0.5, 0, 1], brightness: 1 },
  /** The haze far up, and the orange fog below it. */
  amber: { north: [0.8, 0.1, 1], south: [1, 0.5, 0], brightness: 1 },
  /** Its blue sunsets, and rust. */
  rust: { north: [0.2, 0.35, 1], south: [1, 0.12, 0], brightness: 1.15 },
  /** The tops of its clouds, and the heat below. */
  haze: { north: [1, 0.9, 0], south: [1, 0, 0.65], brightness: 1 },
  /** Teal, and magenta. */
  home: { north: [0, 1, 1], south: [1, 0, 1], brightness: 1 },
  /** The sea, and what is under it. Indigo is dark to the eye. */
  deep: { north: [0, 1, 0.85], south: [0.4, 0.15, 1], brightness: 1.15 },
  /** Mint, and gold. From far away the lamp reaches less of a giant. */
  halo: { north: [0, 1, 0.65], south: [1, 0.6, 0], brightness: 1.15 },
  /** Amber bands, and the red spot. */
  magnus: { north: [1, 0.65, 0.05], south: [1, 0, 0.3], brightness: 1.2 },
}
