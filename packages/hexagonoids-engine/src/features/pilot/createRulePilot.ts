import type { RNG } from '@neat-evolution/utils'

import {
  BULLET_LIFETIME,
  BULLET_SPEED,
  RADIUS,
  ROCK_SMALL_RADIUS,
} from '../engine/constants.js'
import { getShipAxes } from '../engine/physics/shipAxes.js'
import type { GameState, PlayerInputState, ShipState } from '../engine/types.js'
import { findCrash, findWayOut, type Move, TURN_SPEED } from './lookAhead.js'
import type { Pilot } from './pilot.js'
import { lookAround, type Sighting } from './sightings.js'

const DEG = Math.PI / 180

/** What makes one pilot different from another. Angles are in radians. */
export interface PilotHabits {
  /** Milliseconds between two looks around. A pilot acts on what it saw one look ago. */
  reaction: number
  /** How far off its aim at a ship can be, to either side. It hits rocks more easily. */
  aimError: number
  /** How well it stops a turn: it lets go of the key this close to the right heading. */
  steadiness: number
  /** The chance that it shoots when it could. */
  trigger: number
  /** How close it likes to be to the ship it is after. */
  keepAway: number
  /** How many seconds before a crash it gets out of the way. */
  nerve: number
  /** How fast it likes to fly, in radians per second. */
  cruise: number
}

const between = (rng: RNG, low: number, high: number): number =>
  low + rng.gen() * (high - low)

/** A pilot like any other, and yet nobody else. */
export function rollHabits(rng: RNG): PilotHabits {
  return {
    reaction: between(rng, 100, 170),
    aimError: between(rng, 25, 45) * DEG,
    steadiness: between(rng, 3, 6) * DEG,
    trigger: between(rng, 0.12, 0.3),
    keepAway: between(rng, 10, 16) * DEG,
    nerve: between(rng, 1.6, 2.2),
    cruise: between(rng, 9, 14) * DEG,
  }
}

/** Seconds that a bullet flies. */
const BULLET_SECONDS = BULLET_LIFETIME / 1000

/**
 * A pilot shoots at nothing further away than this. A player sees about as far, so nobody is hit by a ship that
 * is not on the screen yet. Two ships that fly at each other could hit from twice as far.
 */
const SHOOTING_RANGE = 14 * DEG

/** A rock closer than this is shot before the pilot flies on to a ship. */
const ROCK_DISTANCE = 12 * DEG

/** The pieces of a rock that is shot closer than this are hard to get away from. */
const PIECES_DISTANCE = 8 * DEG

/** A rock flies straight on, so the aim is off by this much less than with a ship. */
const ROCK_AIM = 0.3

/** Milliseconds that a pilot stays after the same ship, at least and at most. */
const CHASE_MS = [5000, 12000] as const

/** Where to shoot to hit something that moves, and how long the bullet takes. */
function findShot(
  { ahead, right, speedAhead, speedRight }: Sighting,
  delay: number
): { angle: number; seconds: number } {
  // Where it will be when the pilot acts.
  const x = ahead + speedAhead * delay
  const y = right + speedRight * delay
  const a = speedAhead ** 2 + speedRight ** 2 - BULLET_SPEED ** 2
  const b = 2 * (x * speedAhead + y * speedRight)
  const c = x ** 2 + y ** 2
  const root = b ** 2 - 4 * a * c
  let seconds = Number.POSITIVE_INFINITY
  if (root >= 0 && Math.abs(a) > 1e-9) {
    for (const sign of [-1, 1]) {
      const time = (-b + sign * Math.sqrt(root)) / (2 * a)
      if (time > 0 && time < seconds) seconds = time
    }
  }
  // Out of reach: fly to where it will be in a moment.
  const lead = Math.min(seconds, BULLET_SECONDS)
  return {
    angle: Math.atan2(y + speedRight * lead, x + speedAhead * lead),
    seconds,
  }
}

/** A ship, or a rock that does not fall into pieces. */
function isSmall({ radius }: Sighting): boolean {
  return radius <= ROCK_SMALL_RADIUS / RADIUS
}

/** The ship flies on without a key. */
const FLY_ON: Move = { angle: 0, thrust: false }

/** The rock that hits the ship first if nobody does anything. */
function findNextToHit(rocks: readonly Sighting[]): Sighting | undefined {
  let next: Sighting | undefined
  let soonest = Number.POSITIVE_INFINITY
  for (const rock of rocks) {
    const crash = findCrash([rock], FLY_ON, 0, soonest)
    if (crash < soonest) {
      soonest = crash
      next = rock
    }
  }
  return next
}

/** What a pilot has made up its mind to do, until its next look. */
interface Plan {
  /** The direction to turn to, on the ground under the ship. */
  headingX: number
  headingY: number
  headingZ: number
  thrust: boolean
  shoot: boolean
}

function makePlan(
  ship: ShipState,
  angle: number,
  thrust: boolean,
  shoot: boolean
): Plan {
  const axes = getShipAxes(ship)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    headingX: axes.forwardX * cos + axes.rightX * sin,
    headingY: axes.forwardY * cos + axes.rightY * sin,
    headingZ: axes.forwardZ * cos + axes.rightZ * sin,
    thrust,
    shoot,
  }
}

const noKeys = (): PlayerInputState => ({
  left: false,
  right: false,
  thrust: false,
  fire: false,
})

/**
 * A pilot of a few fixed rules, in this order:
 *
 * 1. Get out of the way of anything that is about to hit the ship.
 * 2. Shoot a rock that comes near.
 * 3. Hunt a ship: one that is near, but not always the nearest, and the same one for a while.
 * 4. With no other ship in the world, shoot the nearest rock.
 *
 * It plays like a person, not like a machine. It looks around a few times a second, acts one look late, and
 * its aim is a little off each time. `habits` differ from pilot to pilot, so that they do not move as one.
 */
export function createRulePilot(
  rng: RNG,
  habits: PilotHabits = rollHabits(rng)
): Pilot {
  const { reaction, aimError, steadiness, trigger, keepAway, nerve, cruise } =
    habits
  let shipId: string | null = null
  let plan: Plan | undefined
  let nextPlan: Plan | undefined
  let looksAt = 0
  let preyId: string | null = null
  let preyUntil = 0

  const pickPrey = (now: number, ships: Sighting[]): Sighting | undefined => {
    const current = ships.find(({ id }) => id === preyId)
    if (current !== undefined && now < preyUntil) return current
    let best: Sighting | undefined
    let lowest = Number.POSITIVE_INFINITY
    for (const ship of ships) {
      const cost = ship.distance * between(rng, 0.5, 1.5)
      if (cost < lowest) {
        lowest = cost
        best = ship
      }
    }
    preyId = best?.id ?? null
    preyUntil = now + between(rng, ...CHASE_MS)
    return best
  }

  const decide = (state: GameState, ship: ShipState): Plan => {
    const delay = reaction / 1000
    const around = lookAround(state, ship)
    const rocks: Sighting[] = []
    const ships: Sighting[] = []
    let nearest: Sighting | undefined
    for (const thing of around) {
      if (thing.kind === 'ship') {
        ships.push(thing)
        continue
      }
      rocks.push(thing)
      if (nearest === undefined || thing.distance < nearest.distance) {
        nearest = thing
      }
    }

    // A rock that is about to hit comes first. Then whatever is near: the ship it hunts, or a rock.
    const prey = pickPrey(state.now, ships)
    const isPreyNear = prey !== undefined && prey.distance < SHOOTING_RANGE
    const isRockNear = nearest !== undefined && nearest.distance < ROCK_DISTANCE
    const target =
      findNextToHit(rocks) ??
      (isRockNear && !isPreyNear ? nearest : (prey ?? nearest))
    if (target === undefined) return makePlan(ship, 0, true, false)

    const shot = findShot(target, delay)
    const canHit =
      shot.seconds < BULLET_SECONDS && target.distance < SHOOTING_RANGE
    const willShoot = canHit && rng.gen() < trigger
    const sloppiness = target.kind === 'rock' ? ROCK_AIM : 1
    const error = (rng.gen() - rng.gen()) * aimError * sloppiness
    const closing =
      -(target.ahead * target.speedAhead + target.right * target.speedRight) /
      Math.max(target.distance, 1e-9)
    // Fly after a ship, but let a rock come.
    const wanted = target.kind === 'rock' ? cruise / 3 : cruise
    const move = {
      angle: shot.angle + error,
      thrust: target.distance > keepAway && closing < wanted,
    }

    // Something that will be shot in time is no danger. The pieces of a close rock are.
    const shotAfter = delay + Math.abs(shot.angle) / TURN_SPEED + shot.seconds
    const isSafe =
      willShoot &&
      shotAfter < nerve &&
      (isSmall(target) || target.distance > PIECES_DISTANCE)
    const except = isSafe ? target : undefined
    if (findCrash(around, move, delay, nerve, except) < nerve) {
      const wayOut = findWayOut(around, delay)
      return makePlan(ship, wayOut.angle, wayOut.thrust, false)
    }
    return makePlan(ship, move.angle, move.thrust, willShoot)
  }

  /** Turn to the heading of the plan, and hold the other keys once the ship points that way. */
  const steer = (ship: ShipState, plan: Plan): PlayerInputState => {
    const axes = getShipAxes(ship)
    const { headingX: x, headingY: y, headingZ: z, thrust, shoot } = plan
    const ahead = x * axes.forwardX + y * axes.forwardY + z * axes.forwardZ
    const right = x * axes.rightX + y * axes.rightY + z * axes.rightZ
    const turn = Math.atan2(right, ahead)
    return {
      left: turn < -steadiness,
      right: turn > steadiness,
      thrust: thrust && Math.abs(turn) < Math.PI / 3,
      fire: shoot && Math.abs(turn) < steadiness * 2,
    }
  }

  return {
    fly: (state, playerId) => {
      const id = state.players.get(playerId)?.shipId ?? null
      const ship = id === null ? undefined : state.ships.get(id)
      if (ship === undefined) return noKeys()
      if (id !== shipId) {
        // A new ship: forget what the last one was doing.
        shipId = id
        plan = undefined
        nextPlan = undefined
        looksAt = state.now
      }
      if (state.now >= looksAt) {
        looksAt = state.now + reaction * between(rng, 0.8, 1.2)
        plan = nextPlan
        nextPlan = decide(state, ship)
      }
      return plan === undefined ? noKeys() : steer(ship, plan)
    },
  }
}
