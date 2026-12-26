// ── Frame / timing ───────────────────────────────────────────────────────────

/** Maximum milliseconds between frames (30 fps) */
export const MAX_DELTA = 1000 / 30

/** Maximum milliseconds to ease */
export const MAX_DURATION = 1000

// ── Sphere ───────────────────────────────────────────────────────────────────

/** Radius of the surface sphere */
export const RADIUS = 5

// ── Ship movement ────────────────────────────────────────────────────────────

/** Radians to turn per second */
export const TURN_RATE = 2.2 * Math.PI

/** Half of the way around the globe, in radians. At top speed a ship flies this far in ten seconds. */
const MAX_DISTANCE = Math.PI

/** Maximum ship speed in radians per second */
export const MAX_SPEED = MAX_DISTANCE / 10

/** Thrust at full strength: how much speed it adds each second, in radians per second */
export const ACCELERATION_RATE = MAX_SPEED * 1.55

/**
 * Strength of the friction (exponential decay coefficient).
 * Used in: Math.exp(-FRICTION_COEFFICIENT * dt)
 */
export const FRICTION_COEFFICIENT = 0.35

// ── Bullet ───────────────────────────────────────────────────────────────────

/** Time in milliseconds to wait between shots */
export const FIRE_COOLDOWN = 1000 * 0.15

/** Bullet speed in radians per second. The ship's own velocity comes on top. */
export const BULLET_SPEED = MAX_SPEED

/** Maximum bullet age in milliseconds */
export const BULLET_LIFETIME = FIRE_COOLDOWN * 6

/** Pitch distance in radians from the center of the ship to the gun tip */
export const GUN_DISTANCE = Math.PI / 180

/** Approximate bullet travel distance in radians over its full lifetime. */
export const BULLET_TRAVEL_DISTANCE = BULLET_SPEED * (BULLET_LIFETIME / 1000)

// ── Rock sizes ───────────────────────────────────────────────────────────────

export const ROCK_LARGE_SIZE = 2 as const
export const ROCK_MEDIUM_SIZE = 1 as const
export const ROCK_SMALL_SIZE = 0 as const

// ── Rock speeds ──────────────────────────────────────────────────────────────

export const ROCK_LARGE_SPEED = MAX_SPEED / (17 / 4)
export const ROCK_MEDIUM_SPEED = MAX_SPEED / (17 / 5)
export const ROCK_SMALL_SPEED = MAX_SPEED / (17 / 6.5)

// ── Rock point values ────────────────────────────────────────────────────────

export const ROCK_LARGE_VALUE = 50
export const ROCK_MEDIUM_VALUE = 100
export const ROCK_SMALL_VALUE = 200

/** Total value of destroying one large rock and all its children */
export const ROCK_TOTAL_VALUE =
  ROCK_LARGE_VALUE * 1 + ROCK_MEDIUM_VALUE * 2 + ROCK_SMALL_VALUE * 4

// ── Rock split ───────────────────────────────────────────────────────────────

const DEG_TO_RAD = Math.PI / 180

export const SPLIT_ROLL_DISTANCE = 1 * DEG_TO_RAD
export const SPLIT_HEADING_OFFSET = 20 * DEG_TO_RAD
export const SPLIT_SPEED_MIN_FACTOR = 0.78
export const SPLIT_SPEED_MAX_FACTOR = 1.35
export const SPLIT_PARENT_INHERITANCE = 0.65
export const SPLIT_BASE_SPEED_WEIGHT = 0.6
export const SPLIT_SPEED_JITTER = 0.12

// ── Collision radii, in world units. Divide by RADIUS for an angle. ──────────

export const SHIP_RADIUS = 0.11
export const BULLET_RADIUS = SHIP_RADIUS / 12
export const ROCK_SMALL_RADIUS = SHIP_RADIUS * 0.6
export const ROCK_MEDIUM_RADIUS = SHIP_RADIUS * 1.2
export const ROCK_LARGE_RADIUS = SHIP_RADIUS * 2.4

// ── Player ───────────────────────────────────────────────────────────────────

export const PLAYER_STARTING_LIVES = 3

// ── Regeneration ─────────────────────────────────────────────────────────────

/** Time in milliseconds to make a ship invulnerable after regenerating */
export const SHIP_REGENERATION_GRACE_PERIOD = 1000 * 2
export const SHIP_REGENERATION_WAIT_PERIOD = 1000 * 1

// ── Arena ────────────────────────────────────────────────────────────────────

/** Points for shooting down another ship: as many as for a large rock and all of its pieces, nearly. */
export const ARENA_KILL_VALUE = 1000

/** Time in milliseconds until an opponent comes back after a crash. */
export const ARENA_RETURN_PERIOD = 1000 * 4

/** Opponents come in one after another in the first milliseconds of a game. */
export const ARENA_ENTRY_PERIOD = 1000 * 5

/** An opponent comes in again when it is further than this from every person, in radians, and flies away. */
export const ARENA_RANGE = 26 * DEG_TO_RAD

/**
 * What an opponent fires does people harm only when it was this close to one of them, in radians. It is a little less than
 * what a wide window shows up and down, so a person sees who shoots.
 */
export const ARENA_GUN_RANGE = 11 * DEG_TO_RAD

// ── Rocks that come in ───────────────────────────────────────────────────────

/**
 * How far around a ship its rocks live, in radians. New rocks come in at this distance, and a rock that
 * drifts further away comes in again. A wide window shows about as much, from its middle to its corners, so
 * a rock that leaves the screen is soon back. More makes the game emptier, less makes it fuller.
 */
export const ROCK_RANGE = 32 * DEG_TO_RAD

/** A rock that comes in flies at the ship, give or take this angle, in radians. Less is more dangerous. */
export const ROCK_AIM_SPREAD = 60 * DEG_TO_RAD

/** Large rocks in the first wave. Every wave brings one more than the last. */
export const WAVE_FIRST_ROCKS = 3

/** Waves stop growing at this many large rocks. */
export const WAVE_MOST_ROCKS = 12

/** The next wave comes in when this many rocks, or fewer, are left around the ship. */
export const WAVE_LEFTOVER_ROCKS = 2

/** Large rocks in the first wave of the arena, if nobody asks for another number. */
export const ARENA_ROCKS = 8

/** Waves in the arena grow by this many large rocks at most, one with each wave. */
export const ARENA_WAVE_GROWTH = 4

/**
 * The next wave of the arena comes in when this share of a first wave is left around the person. There, two medium rocks
 * count as a large one, and four small ones too. Less is more of a breath between two waves.
 */
export const ARENA_LEFTOVER = 3 / 8

// ── The overseer's world ─────────────────────────────────────────────────────

/**
 * How much rock is on the globe, counted in large ones, if nobody asks for another amount. The screen then shows as many as
 * in Play.
 */
export const GLOBE_ROCKS = 32

/** Small pieces make up this share of the rock in the overseer's world at most. More is a world of crumbs. */
export const GLOBE_SMALL_SHARE = 1 / 3
