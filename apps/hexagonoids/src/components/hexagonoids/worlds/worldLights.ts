/**
 * The light of each world. The ground, the ships and the rocks are grey and white everywhere, and only the light gives them a colour. So
 * a world is nothing but its lamps.
 *
 * Home has three: one over each pole, and one over the camera that takes the colour of the latitude below it. What makes it look the way it
 * does are two strong colours, far apart but not opposite, with a clear third one where they meet. So one always sees where on the
 * globe one is. The other worlds have the same lamps in the same places, and most of them have a `rig` with more.
 */

import type { WorldId } from '@heygrady/hexagonoids-engine'

export type LightColor = readonly [red: number, green: number, blue: number]

export interface WorldLight {
  /** Over the north pole and over the south pole. In between it is a mixture. */
  readonly north: LightColor
  readonly south: LightColor
  /** How strong all lamps are. Home has 1. */
  readonly brightness: number
  /** What Home does not have. The ground of such a world gets its light from `lightShader.ts`. */
  readonly rig?: Rig
}

export interface Rig {
  /** A third colour between the other two. */
  readonly middle?: LightColor
  /** How fast the colours change from the equator on. With 1 they change all the way to the poles. */
  readonly edge?: number
  /** The two colours take turns from north to south. */
  readonly bands?: boolean
  /** Light from above, everywhere on the globe. One sees the colours from far away too. */
  readonly glimmer?: number
  /** How strong the lamp over the camera is on the ground. Ships and rocks have all of it. */
  readonly lamp?: number
  /** Light from the side of the sun, as strong as the colour is. */
  readonly sun?: LightColor
  /** The colours lean so far to one side, in degrees, and that side goes round in so many seconds. */
  readonly lean?: number
  readonly round?: number
  /** How strong the light from the planet is that it goes round. */
  readonly glow?: number
  /** How much of its light is left in the middle of an eclipse. That is when its planet is before the sun. */
  readonly eclipse?: number
}

export const WORLD_LIGHTS: Record<WorldId, WorldLight> = {
  /** One cold light from far away, and a night. */
  ultima: {
    north: [0.6, 0.86, 1],
    south: [0.6, 0.86, 1],
    brightness: 0.95,
    rig: { lamp: 0.34, sun: [1.3, 2, 2.5] },
  },
  /** Silver, and the teal and magenta of Home from the side. It is the calmest one. */
  pale: {
    north: [0.8, 0.88, 1],
    south: [0.8, 0.82, 0.95],
    brightness: 0.9,
    rig: { glow: 1.6, lamp: 0.8 },
  },
  /** Red all over, and amber from the side of Magnus. When that passes the sun, hardly anything else is left. */
  brim: {
    north: [1, 0.1, 0.12],
    south: [1, 0.04, 0.16],
    brightness: 1,
    rig: { glow: 1.2, eclipse: 0.16 },
  },
  /** A sunset. The sun is near. */
  cinder: {
    north: [1, 0.72, 0.05],
    south: [0.4, 0.05, 1],
    brightness: 1.1,
    rig: { middle: [1, 0.08, 0.5], edge: 1.6, glimmer: 0.5 },
  },
  /** The haze far up, and the orange fog below it. The haze still shines a little when Halo passes the sun. */
  amber: {
    north: [0.8, 0.1, 1],
    south: [1, 0.5, 0],
    brightness: 1,
    rig: { eclipse: 0.42 },
  },
  /** Its blue sunsets, and rust, with a sharp edge between them. */
  rust: {
    north: [0.15, 0.35, 1],
    south: [1, 0.1, 0.05],
    brightness: 1.15,
    rig: { edge: 14, glimmer: 0.35 },
  },
  /** The tops of its clouds, and the heat below. */
  haze: { north: [1, 0.9, 0], south: [1, 0, 0.65], brightness: 1 },
  /** Teal, and magenta. */
  home: { north: [0, 1, 1], south: [1, 0, 1], brightness: 1 },
  /** The sea, and what is under it. The colours drift round the globe. */
  deep: {
    north: [0, 1, 0.7],
    south: [0.35, 0.1, 1],
    brightness: 1.15,
    rig: {
      middle: [0, 0.45, 1],
      edge: 1.4,
      glimmer: 0.35,
      lean: 40,
      round: 180,
    },
  },
  /** Mint, and gold, and the thin shadows of the rings. */
  halo: {
    north: [0, 1, 0.65],
    south: [1, 0.6, 0],
    brightness: 1.15,
    rig: { glimmer: 0.3 },
  },
  /** Bands of amber and crimson. */
  magnus: {
    north: [1, 0.6, 0.05],
    south: [1, 0, 0.22],
    brightness: 1.2,
    rig: { bands: true, glimmer: 0.8 },
  },
}
