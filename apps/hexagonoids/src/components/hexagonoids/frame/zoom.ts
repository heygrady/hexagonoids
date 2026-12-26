/**
 * How far away the camera is. The view key goes from one step to the next.
 *
 * Only the picture changes. The rules of the game ask what is on screen, and they always go by the normal view. With
 * the whole globe in the picture, no rock could come in.
 */

import { CAMERA_RADIUS, RADIUS } from '../constants'
import { FIELD_OF_VIEW } from '../render/camera'
import type { View } from './view'

/** The view of the game, one that shows twice as much up and down, and one of all that there is to see of the globe. */
export type Zoom = 'normal' | 'further' | 'globe'

const NEXT: Record<Zoom, Zoom> = {
  normal: 'further',
  further: 'globe',
  globe: 'normal',
}

const FURTHER = 9.5

/** The globe takes this share of the screen, from top to bottom or from side to side. */
const GLOBE_SHARE = 0.96

/** The time in which the camera goes most of the way (63%) to its next step, in milliseconds. */
const EASE_MS = 200

/** Look from the next step from now on. After the last comes the first. */
export function nextZoom(view: View): void {
  view.zoom = NEXT[view.zoom]
}

function distanceOf({ zoom, width, height }: View): number {
  if (zoom === 'normal') return CAMERA_RADIUS
  if (zoom === 'further') return FURTHER
  const slope = Math.tan(FIELD_OF_VIEW / 2) * Math.min(1, width / height)
  return RADIUS / Math.sin(Math.atan(slope * GLOBE_SHARE))
}

/** Bring the camera closer to its step. Call it before each picture. */
export function easeZoom(view: View, milliseconds: number): void {
  const goal = distanceOf(view)
  const left = (view.distance - goal) * Math.exp(-milliseconds / EASE_MS)
  view.distance = Math.abs(left) < 0.001 ? goal : goal + left
}
