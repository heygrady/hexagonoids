/**
 * The light of each world. The ground, the ships and the rocks are grey and white everywhere, and only the light gives them
 * a colour. It is taken from what the real body looks like.
 */

import type { WorldId } from '@heygrady/hexagonoids-engine'

export type LightColor = readonly [red: number, green: number, blue: number]

export interface WorldLight {
  /** Over the north pole and over the south pole. In between it is a mixture. */
  readonly north: LightColor
  readonly south: LightColor
  /** How strong all lamps are. Earth has 1. */
  readonly brightness: number
}

export const WORLD_LIGHTS: Record<WorldId, WorldLight> = {
  /** Cream ice, and dark rust. */
  pluto: { north: [1, 0.8, 0.55], south: [0.8, 0.25, 0.25], brightness: 0.7 },
  /** Silver, and dusk. */
  moon: { north: [0.8, 0.9, 1], south: [0.5, 0.55, 0.95], brightness: 0.7 },
  /** Sulphur, and lava. */
  io: { north: [0.7, 1, 0], south: [1, 0.25, 0], brightness: 0.95 },
  /** Bare rock in a hard light. */
  mercury: { north: [1, 0.85, 0.6], south: [0.65, 0.45, 0.9], brightness: 0.9 },
  /** Haze, and the orange fog below it. */
  titan: { north: [0.2, 0.55, 1], south: [1, 0.5, 0], brightness: 0.9 },
  /** Dust, and rust. */
  mars: { north: [1, 0.65, 0.35], south: [1, 0.15, 0.05], brightness: 0.95 },
  /** The tops of its clouds, and the heat below. */
  venus: { north: [1, 0.9, 0.3], south: [1, 0.4, 0.05], brightness: 0.95 },
  /** Teal, and magenta. */
  earth: { north: [0, 1, 1], south: [1, 0, 1], brightness: 1 },
  /** Methane, and the deep. */
  neptune: { north: [0, 0.75, 1], south: [0.15, 0.15, 1], brightness: 1.1 },
  /** The pale storm at its pole, and gold. */
  saturn: { north: [0.65, 0.95, 0.75], south: [1, 0.65, 0.2], brightness: 0.8 },
  /** Its white bands, and the red spot. */
  jupiter: { north: [1, 0.8, 0.55], south: [1, 0.3, 0.15], brightness: 0.85 },
}
