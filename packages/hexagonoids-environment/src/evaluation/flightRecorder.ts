import {
  ARENA_KILL_VALUE,
  type GameState,
  MAX_SPEED,
  type PlayerInputState,
  type PlayerState,
  type ShipState,
} from '@heygrady/hexagonoids-engine'

/** Something that a pilot's bullet destroyed. */
export interface Hit {
  what: 'rock' | 'ship'
  points: number
  /** How fast the pilot's ship flew at that moment, as a share of the top speed. */
  speed: number
}

/** A ship that flies at least this share of the top speed counts as moving. */
export const MOVING_SPEED = 0.2

/** What a pilot did in one game. */
export interface GameMetrics {
  /** All points together, also those that an opponent of the arena loses with its last ship. */
  score: number
  deaths: number
  shotsFired: number
  /** Every hit, in order. */
  hits: Hit[]
  /** How far the ships flew over the ground. */
  distanceTraveled: number
  /** Milliseconds of the game: until the last crash, or until time ran out. */
  timeAlive: number
  elapsedTicks: number
  /** Steps in which a ship was flying. */
  aliveFrames: number
  /** Milliseconds in which it moved, see `MOVING_SPEED`. */
  timeMoving: number
  /** Steps of those in which the button was down. */
  thrustFrames: number
  fireFrames: number
  leftFrames: number
  rightFrames: number
}

const newMetrics = (): GameMetrics => ({
  score: 0,
  deaths: 0,
  shotsFired: 0,
  hits: [],
  distanceTraveled: 0,
  timeAlive: 0,
  elapsedTicks: 0,
  aliveFrames: 0,
  timeMoving: 0,
  thrustFrames: 0,
  fireFrames: 0,
  leftFrames: 0,
  rightFrames: 0,
})

/** Writes down what the pilot of one player does. */
export interface FlightRecorder {
  metrics: GameMetrics
  /** Call it before a step, with the keys that are down in it. */
  beforeStep: (pressed: PlayerInputState) => void
  afterStep: () => void
  /** Call it when the player gets points. */
  hit: (points: number) => void
}

export function createFlightRecorder(
  state: GameState,
  player: PlayerState,
  dtMs: number
): FlightRecorder {
  const metrics = newMetrics()
  const { radius, stretch } = state.world
  const topSpeed = MAX_SPEED * stretch
  const shipOf = (): ShipState | undefined =>
    player.shipId == null ? undefined : state.ships.get(player.shipId)
  let speed = 0
  let firedAt = shipOf()?.firedAt ?? null

  return {
    metrics,
    beforeStep: (pressed) => {
      const ship = shipOf()
      if (ship === undefined) return
      speed = ship.angularVelocity.length() / topSpeed
      metrics.aliveFrames++
      if (speed >= MOVING_SPEED) metrics.timeMoving += dtMs
      if (pressed.thrust) metrics.thrustFrames++
      if (pressed.fire) metrics.fireFrames++
      if (pressed.left) metrics.leftFrames++
      if (pressed.right) metrics.rightFrames++
    },
    afterStep: () => {
      metrics.elapsedTicks++
      const ship = shipOf()
      if (ship === undefined) return
      metrics.distanceTraveled +=
        ship.angularVelocity.length() * radius * (dtMs / 1000)
      if (ship.firedAt === firedAt) return
      firedAt = ship.firedAt
      if (firedAt != null) metrics.shotsFired++
    },
    hit: (points) => {
      metrics.score += points
      metrics.hits.push({
        what: points === ARENA_KILL_VALUE ? 'ship' : 'rock',
        points,
        speed,
      })
    },
  }
}
