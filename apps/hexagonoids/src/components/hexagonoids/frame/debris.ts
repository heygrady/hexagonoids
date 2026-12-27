/**
 * What flies off when something is hit: sparks, and the pieces of a broken ship. They only look good, and
 * the engine knows nothing of them.
 *
 * Each one flies straight, at one speed. So its age says where it is, and nothing has to be moved.
 */

import { Quaternion, Vector3, type World } from '@heygrady/hexagonoids-engine'

import {
  BULLET_SCALE,
  EXPLOSION_LARGE_SPEED,
  EXPLOSION_SMALL_LIFETIME,
  EXPLOSION_SMALL_SPEED,
  SHIP_SCALE,
  TURN_RATE,
} from '../constants'
import {
  addInstance,
  type Instances,
  type Lists,
  type Rotation,
} from '../render/instances'
import { SHIP_SHAPES, type ShipLook } from '../ship/shipShapes'

const SPARKS = 6

interface Flight {
  start: Quaternion
  /** What it turns about on its way round the globe. */
  axis: Vector3
  /** Radians of Earth a second. */
  speed: number
  bornAt: number
  /** Milliseconds. */
  lifetime: number
}

interface Piece extends Flight {
  look: ShipLook
  /** Which piece of that ship. */
  index: number
  yaw: number
  /** Radians a second. */
  spin: number
}

export interface Debris {
  /** Sparks. The slowest is `speed` radians of Earth a second, and the first is gone after `lifetime` milliseconds. */
  addSparks(at: Rotation, speed: number, lifetime: number, now: number): void
  /** The pieces of a ship, with sparks. */
  addWreck(at: Rotation, yaw: number, look: ShipLook, now: number): void
  fill(lists: Lists, now: number): void
  /** The game's clock was set to another time. That takes no time for what is in the air. */
  resetClock(from: number, to: number): void
}

/** The axis to turn about, to leave a point of the globe in a direction. */
function axisFor(start: Quaternion, heading: number): Vector3 {
  const ahead = new Vector3(Math.sin(heading), 0, Math.cos(heading))
  return Vector3.Cross(
    Vector3.Up().applyRotationQuaternion(start),
    ahead.applyRotationQuaternion(start)
  ).normalize()
}

export function createDebris({ radius, stretch }: World): Debris {
  let sparks: Flight[] = []
  let pieces: Piece[] = []

  const seconds = (flight: Flight, now: number) => (now - flight.bornAt) / 1000
  const addFlight = (
    list: Instances,
    flight: Flight,
    now: number,
    yaw: number,
    scale: number
  ) => {
    const angle = flight.speed * stretch * seconds(flight, now)
    const q = Quaternion.RotationAxis(flight.axis, angle).multiply(flight.start)
    addInstance(list, q, 0, radius, 0, yaw, scale)
  }

  const addSparks: Debris['addSparks'] = (at, speed, lifetime, now) => {
    const start = new Quaternion(at.x, at.y, at.z, at.w)
    for (let i = 0; i < SPARKS; i++) {
      sparks.push({
        start,
        axis: axisFor(start, Math.random() * Math.PI * 2 - Math.PI),
        speed: speed + Math.random() * speed,
        lifetime: lifetime + Math.random() * lifetime,
        bornAt: now,
      })
    }
  }

  return {
    addSparks,
    addWreck(at, yaw, look, now) {
      const start = new Quaternion(at.x, at.y, at.z, at.w)
      for (const index of SHIP_SHAPES[look].pieces.keys()) {
        const heading = yaw + (Math.random() * Math.PI - Math.PI / 2)
        pieces.push({
          start,
          look,
          index,
          yaw,
          axis: axisFor(start, heading),
          speed:
            EXPLOSION_LARGE_SPEED + Math.random() * EXPLOSION_LARGE_SPEED * 2,
          spin: Math.random() < 0.5 ? -TURN_RATE : TURN_RATE,
          lifetime:
            EXPLOSION_SMALL_LIFETIME +
            Math.random() * EXPLOSION_SMALL_LIFETIME * 2,
          bornAt: now,
        })
      }
      addSparks(at, EXPLOSION_SMALL_SPEED, EXPLOSION_SMALL_LIFETIME, now)
    },
    fill({ bullets, ships }, now) {
      const isFlying = (flight: Flight) =>
        now - flight.bornAt <= flight.lifetime
      if (!sparks.every(isFlying)) sparks = sparks.filter(isFlying)
      if (!pieces.every(isFlying)) pieces = pieces.filter(isFlying)

      for (const spark of sparks) {
        addFlight(bullets, spark, now, 0, BULLET_SCALE)
      }
      for (const piece of pieces) {
        const list = ships[piece.look].pieces[piece.index]
        if (list === undefined) continue
        const yaw = piece.yaw + piece.spin * seconds(piece, now)
        addFlight(list, piece, now, yaw - Math.PI / 2, SHIP_SCALE)
      }
    },
    resetClock(from, to) {
      for (const flight of [...sparks, ...pieces]) {
        // What came in the tick that did this is newer than `from`.
        flight.bornAt = Math.min(to, flight.bornAt - from + to)
      }
    },
  }
}
