/**
 * EXPERIMENT, to be removed. Sparks and pieces of ship, as plain records that a frame moves on.
 * The random numbers are drawn in the same order as today's code, so the two can be compared.
 */

import { Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'
import {
  EXPLOSION_LARGE_SPEED,
  EXPLOSION_SMALL_LIFETIME,
  EXPLOSION_SMALL_SPEED,
  TURN_RATE,
} from '../../components/hexagonoids/constants'
import type { Rotation } from '../../components/hexagonoids/render/instances'

const SPARKS = 6

interface Piece {
  rotation: Quaternion
  axis: Vector3
  /** Radians a second. */
  speed: number
  bornAt: number
  lifetime: number
}

export interface Segment extends Piece {
  shape: 0 | 1 | 2
  yaw: number
  spin: 1 | -1
}

export interface Effects {
  sparks: Piece[]
  segments: Segment[]
}

export function createEffects(): Effects {
  return { sparks: [], segments: [] }
}

/** The axis to turn about, to leave a point of the globe in a direction. */
function axisFor(rotation: Quaternion, heading: number): Vector3 {
  const up = Vector3.Up().applyRotationQuaternion(rotation)
  const ahead = Vector3.Forward()
    .applyRotationQuaternion(Quaternion.RotationAxis(Vector3.Up(), heading))
    .applyRotationQuaternion(rotation)
  return Vector3.Cross(up, ahead).normalize()
}

export function addSparks(
  effects: Effects,
  at: Rotation,
  speed: number,
  lifetime: number,
  now: number
): void {
  for (let i = 0; i < SPARKS; i++) {
    const rotation = new Quaternion(at.x, at.y, at.z, at.w)
    const heading = Math.random() * Math.PI * 2 - Math.PI
    effects.sparks.push({
      rotation,
      axis: axisFor(rotation, heading),
      speed: speed + Math.random() * speed,
      lifetime: lifetime + Math.random() * lifetime,
      bornAt: now,
    })
  }
}

export function addExplosion(
  effects: Effects,
  at: Rotation,
  shipYaw: number,
  now: number
): void {
  for (const shape of [0, 1, 2] as const) {
    const rotation = new Quaternion(at.x, at.y, at.z, at.w)
    const heading = shipYaw + (Math.random() * Math.PI - Math.PI / 2)
    effects.segments.push({
      shape,
      rotation,
      yaw: shipYaw,
      axis: axisFor(rotation, heading),
      speed: EXPLOSION_LARGE_SPEED + Math.random() * EXPLOSION_LARGE_SPEED * 2,
      spin: Math.random() < 0.5 ? -1 : 1,
      lifetime:
        EXPLOSION_SMALL_LIFETIME + Math.random() * EXPLOSION_SMALL_LIFETIME * 2,
      bornAt: now,
    })
  }
  addSparks(effects, at, EXPLOSION_SMALL_SPEED, EXPLOSION_SMALL_LIFETIME, now)
}

export function moveEffects(
  effects: Effects,
  now: number,
  milliseconds: number
): void {
  const seconds = milliseconds / 1000
  const alive = (piece: Piece) => now - piece.bornAt <= piece.lifetime
  effects.sparks = effects.sparks.filter(alive)
  effects.segments = effects.segments.filter(alive)
  for (const piece of [...effects.sparks, ...effects.segments]) {
    piece.rotation = Quaternion.RotationAxis(piece.axis, piece.speed * seconds)
      .multiply(piece.rotation)
      .normalize()
  }
  for (const segment of effects.segments) {
    segment.yaw += segment.spin * TURN_RATE * seconds
  }
}
