import {
  BULLET_TRAVEL_DISTANCE,
  MAX_SPEED,
  RADIUS,
  ROCK_SMALL_SPEED,
} from '@heygrady/hexagonoids-engine'

/**
 * Angular radius of the sphere of influence in radians: 28.8 degrees, a little less than the engine's
 * `ROCK_RANGE`, where rocks come in. It is the reach of a bullet times the shape of a wide screen (16:9).
 */
export const SOI_ANGULAR_RADIUS = BULLET_TRAVEL_DISTANCE * (16 / 9)

/**
 * Arc distance of the SOI on the sphere surface (world units).
 * Rocks are visible well before they reach the ship from any direction.
 */
export const SOI_ARC_DISTANCE = SOI_ANGULAR_RADIUS * RADIUS

/** Maximum closing speed between ship and rock (rad/s) */
export const MAX_CLOSING_SPEED = MAX_SPEED + ROCK_SMALL_SPEED
