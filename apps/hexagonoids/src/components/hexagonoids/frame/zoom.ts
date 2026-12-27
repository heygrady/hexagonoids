/**
 * How far away the camera is. The view key goes from one step to the next. After a round without opponents the camera also pulls
 * back by itself, from any step.
 *
 * Only the picture changes. The rules of the game ask what is on screen, and they always go by the normal view. With
 * the whole globe in the picture, no rock could come in.
 */

import { easeCubicInOut } from 'd3-ease'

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

/** The camera takes so long to pull back, and to come down again before the next round begins, in milliseconds. */
export const PULL_BACK_MS = 7000
export const COME_BACK_MS = 2000

/** On the way out to the whole globe, or back to the step of the view. */
export interface Flight {
  isOut: boolean
  from: number
  /** How long ago it began, in milliseconds. */
  since: number
}

/** Pull slowly back until the whole globe is in the picture, and stay there. Call it as often as you like. */
export function pullBack(view: View): void {
  if (view.flight?.isOut === true) return
  view.flight = { isOut: true, from: view.distance, since: 0 }
}

/** Come down again to where the player looks from. Without a `pullBack` before it, nothing happens. */
export function comeBack(view: View): void {
  if (view.flight?.isOut !== true) return
  view.flight = { isOut: false, from: view.distance, since: 0 }
}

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
  const { flight } = view
  if (flight !== undefined) {
    const { from, isOut } = flight
    flight.since += milliseconds
    const share = Math.min(
      1,
      flight.since / (isOut ? PULL_BACK_MS : COME_BACK_MS)
    )
    const end = distanceOf(isOut ? { ...view, zoom: 'globe' } : view)
    // Each moment it gets further by the same share, so it looks even from near and from far.
    view.distance = from * (end / from) ** easeCubicInOut(share)
    if (share === 1 && !isOut) view.flight = undefined
    return
  }
  const goal = distanceOf(view)
  const left = (view.distance - goal) * Math.exp(-milliseconds / EASE_MS)
  view.distance = Math.abs(left) < 0.001 ? goal : goal + left
}
