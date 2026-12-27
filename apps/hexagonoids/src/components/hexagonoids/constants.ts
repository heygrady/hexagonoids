/** Maximum milliseconds between frames */
export const MAX_DELTA = 1000 / 30 // 30 frames a second

/** Maximum milliseconds to ease */
export const MAX_DURATION = 1000

/** Time in milliseconds between toggles of the tail visibility state */
export const TAIL_BLINK_DURATION = 125

/** Radians to turn per second */
export const TURN_RATE = 2.2 * Math.PI

/** Radius of Earth's globe. Other worlds have their own: see `World` in the engine. */
export const RADIUS = 5
/** Above the ground, on every world. */
export const CAMERA_HEIGHT = 2.4
/** How far the camera is from the middle of Earth. */
export const CAMERA_RADIUS = RADIUS + CAMERA_HEIGHT
export const SPOTLIGHT_HEIGHT = 4

export const SCREEN_EDGE_BUFFER = 0.35 // 0.2 is too close, 0.4 is too far

/** Half of the way around the globe, in radians. At top speed a ship flies this far in ten seconds. */
const MAX_DISTANCE = Math.PI

/** Maximum ship speed in radians per second. Like all speeds here it is that of Earth: multiply it by `World.stretch`. */
export const MAX_SPEED = MAX_DISTANCE / 10

/** Bullet speed in radians per second */
export const BULLET_SPEED = MAX_SPEED

export const EXPLOSION_LARGE_SPEED = BULLET_SPEED / 6
export const EXPLOSION_MEDIUM_SPEED = BULLET_SPEED / 8
export const EXPLOSION_SMALL_SPEED = BULLET_SPEED / 10

export const SHIP_SCALE = 2 / 1000
export const BULLET_SCALE = (12 * 1) / 1000

export const ROCK_SMALL_SCALE = (15 * 1) / 1000
export const ROCK_MEDIUM_SCALE = 1.2 * (ROCK_SMALL_SCALE / 0.6)
export const ROCK_LARGE_SCALE = 2.4 * (ROCK_SMALL_SCALE / 0.6)

/** Time in milliseconds to wait between shots */
export const FIRE_COOLDOWN = 1000 * 0.15

/** Maximum bullet age in milliseconds */
export const BULLET_LIFETIME = FIRE_COOLDOWN * 6
export const EXPLOSION_LARGE_LIFETIME = BULLET_LIFETIME / 1.5
export const EXPLOSION_MEDIUM_LIFETIME = BULLET_LIFETIME / 2
export const EXPLOSION_SMALL_LIFETIME = BULLET_LIFETIME / 3

export const ROCK_LARGE_SIZE = 2
export const ROCK_MEDIUM_SIZE = 1
export const ROCK_SMALL_SIZE = 0

export const PLAYER_STARTING_LIVES = 3

/** Default player ID for single-player mode */
export const DEFAULT_PLAYER_ID = 'player-1'

export const CELL_VISITED_DURATION = MAX_DURATION * 2
export const CELL_VISITED_OPACITY = 0.35

/** Time in milliseconds to make a ship invulnerable after regenerating */
export const SHIP_REGENERATION_GRACE_PERIOD = 1000 * 2

/**
 * For so many milliseconds after the last crash of a round or of a game, only Escape counts. The player still flies in their
 * mind, and presses all keys at once.
 */
export const KEY_LOCK_DURATION = 4000
