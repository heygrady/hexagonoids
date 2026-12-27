/**
 * How far away the camera is. The view key goes from one step to the next.
 *
 * Only the picture changes. The rules of the game ask what is on screen, and they always go by the normal view. With
 * the whole globe in the picture, no rock could come in.
 */

import { FIELD_OF_VIEW, normalDistance } from '../render/camera'
import type { View } from './view'

/** The view of the game, one that shows twice as much up and down, and one of all that there is to see of the globe. */
export type Zoom = 'normal' | 'further' | 'globe'

const NEXT: Record<Zoom, Zoom> = {
  normal: 'further',
  further: 'globe',
  globe: 'normal',
}

/** Above the ground. */
const FURTHER = 4.5

/** The globe takes this share of the screen, from top to bottom or from side to side. */
const GLOBE_SHARE = 0.96

/** The time in which the camera goes most of the way (63%) to its next step, in milliseconds. */
const EASE_MS = 200

/** Look from the next step from now on. After the last comes the first. */
export function nextZoom(view: View): void {
  view.zoom = NEXT[view.zoom]
}

function distanceOf({ world, zoom, width, height }: View): number {
  const { radius } = world
  const normal = normalDistance(world)
  if (zoom === 'normal') return normal
  const slope = Math.tan(FIELD_OF_VIEW / 2) * Math.min(1, width / height)
  const globe = radius / Math.sin(Math.atan(slope * GLOBE_SHARE))
  if (zoom === 'globe') return globe
  // From so far away one would see all of a small world, so there the step is halfway.
  return Math.min(radius + FURTHER, (normal + globe) / 2)
}

/** Bring the camera closer to its step. Call it before each picture. */
export function easeZoom(view: View, milliseconds: number): void {
  const goal = distanceOf(view)
  const left = (view.distance - goal) * Math.exp(-milliseconds / EASE_MS)
  view.distance = Math.abs(left) < 0.001 ? goal : goal + left
}
