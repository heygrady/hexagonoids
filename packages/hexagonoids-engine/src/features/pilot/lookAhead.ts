import { ACCELERATION_RATE, TURN_RATE } from '../engine/constants.js'
import { SHIP_ANGLE, type Sighting } from './sightings.js'

/** Room to leave around anything that could be hit, in radians. */
const MARGIN = 1.5 * (Math.PI / 180)

/** How fast a pilot thinks that it turns, and how fast its ship picks up speed. */
export const TURN_SPEED = TURN_RATE * 0.6
const PUSH = ACCELERATION_RATE * 0.75

/** How far ahead a pilot thinks when it looks for a way out, in seconds. */
const LOOKAHEAD = 2.4
const LOOKAHEAD_STEP = 0.15
const MOMENTS: number[] = []
for (let t = LOOKAHEAD_STEP; t <= LOOKAHEAD; t += LOOKAHEAD_STEP) {
  MOMENTS.push(t)
}

/** The ways out it thinks of: this many directions, or no thrust at all. */
const WAYS_OUT = 12

/** Added to a distance, so that rounding never rules out something that counts. */
const ROUNDING = 1e-12

/** A direction to turn to, from where the ship points now, and whether to thrust that way. */
export interface Move {
  angle: number
  thrust: boolean
}

/** How far the ship gets by the thrust of a move, after `t` seconds. */
function pushedBy({ angle, thrust }: Move, delay: number, t: number): number {
  if (!thrust) return 0
  const pushFrom = delay + Math.abs(angle) / TURN_SPEED
  return (PUSH * Math.max(0, t - pushFrom) ** 2) / 2
}

/** The room that is left between the ship and a thing at this place. Below zero is a crash. */
const roomAt = (x: number, y: number, radius: number): number =>
  Math.hypot(x, y) - radius - SHIP_ANGLE - MARGIN

/** How close a thing can come before there is no room left, or a little more. */
const reachOf = ({ radius }: Sighting): number =>
  radius + SHIP_ANGLE + MARGIN + ROUNDING

/**
 * Seconds until a move ends in a crash with one of the things. Infinity if that takes `until` seconds or longer, or if it
 * is further ahead than the pilot thinks. `except` is a thing that does not count.
 */
export function findCrash(
  things: readonly Sighting[],
  move: Move,
  delay: number,
  until: number,
  except?: Sighting
): number {
  const cos = Math.cos(move.angle)
  const sin = Math.sin(move.angle)
  const farthest = pushedBy(move, delay, LOOKAHEAD)
  let crash = until
  for (const thing of things) {
    if (thing === except) continue
    const { ahead, right, speedAhead, speedRight, radius, distance } = thing
    const reach = reachOf(thing)
    // Most things cannot get here in time, whatever way they go.
    const speed = Math.abs(speedAhead) + Math.abs(speedRight)
    if (distance - speed * LOOKAHEAD - farthest > reach) continue
    for (const t of MOMENTS) {
      if (t >= crash) break
      const pushed = pushedBy(move, delay, t)
      const x = ahead + speedAhead * t - pushed * cos
      const y = right + speedRight * t - pushed * sin
      // The squares are quick to compare. Only the last word needs a root.
      if (x * x + y * y < reach * reach && roomAt(x, y, radius) < 0) crash = t
    }
  }
  return crash < until ? crash : Number.POSITIVE_INFINITY
}

/** Three numbers for each thing at each moment: ahead, right and how close it can come. It only grows. */
let places = new Float64Array(0)

/** Notes where all things are at each moment, if the ship does nothing. */
function foresee(things: readonly Sighting[]): void {
  const size = things.length * MOMENTS.length * 3
  if (places.length < size) places = new Float64Array(size * 2)
  let i = 0
  for (const t of MOMENTS) {
    for (const thing of things) {
      places[i++] = thing.ahead + thing.speedAhead * t
      places[i++] = thing.right + thing.speedRight * t
      places[i++] = reachOf(thing)
    }
  }
}

/**
 * The move that keeps the ship whole. The later the crash the better, and without a crash, or with one at the same
 * moment, the more room the better.
 */
export function findWayOut(things: readonly Sighting[], delay: number): Move {
  foresee(things)
  let best: Move = { angle: 0, thrust: false }
  let bestCrash = Number.NEGATIVE_INFINITY
  let bestRoom = Number.NEGATIVE_INFINITY

  for (let way = -1; way < WAYS_OUT; way++) {
    const move =
      way < 0
        ? best
        : { angle: (way / WAYS_OUT - 0.5) * Math.PI * 2, thrust: true }
    const cos = Math.cos(move.angle)
    const sin = Math.sin(move.angle)
    let room = Number.POSITIVE_INFINITY
    let crash = Number.POSITIVE_INFINITY
    let i = 0
    for (const t of MOMENTS) {
      const pushed = pushedBy(move, delay, t)
      const pushedAhead = pushed * cos
      const pushedRight = pushed * sin
      for (let k = 0; k < things.length; k++, i += 3) {
        const x = (places[i] as number) - pushedAhead
        const y = (places[i + 1] as number) - pushedRight
        // Only what is closer than anything before it changes the room.
        const reach = room + (places[i + 2] as number)
        if (x * x + y * y >= reach * reach || reach < 0) continue
        room = Math.min(room, roomAt(x, y, things[k]?.radius ?? 0))
      }
      if (room < 0) {
        crash = t
        break
      }
      // It cannot become the best any more.
      if (bestCrash === crash && room <= bestRoom) break
    }
    if (crash === bestCrash ? room > bestRoom : crash > bestCrash) {
      best = move
      bestCrash = crash
      bestRoom = room
    }
  }
  return best
}
