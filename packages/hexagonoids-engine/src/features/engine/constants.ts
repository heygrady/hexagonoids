/**
 * The numbers of the game. Everything on the ground is on a globe as large as Home here, so **angles and turns are those of
 * Home**. On another world the same length is another angle: see `world.ts`.
 */

// ── Frame / timing ───────────────────────────────────────────────────────────

/** Maximum milliseconds between frames (30 fps) */
export const MAX_DELTA = 1000 / 30

/** Maximum milliseconds to ease */
export const MAX_DURATION = 1000

// ── Sphere ───────────────────────────────────────────────────────────────────

/** Radius of Home's globe. Other worlds have their own. */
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

/** Burst reserve drained per fired shot (100% = 18 rapid shots, 4.5 shots per small rock). */
export const BURST_SHOT_COST = 1 / 18

/** Burst reserve replenished when destroying a small rock (25% = 1 HUD quarter-tick). */
export const BURST_SMALL_ROCK_GAIN = 0.25

/** Burst reserve replenished when destroying an enemy ship (40% = big reward in the food chain). */
export const BURST_SHIP_KILL_GAIN = 0.4

/** Human burst pause (ms) after a burst completes at each burst reserve tier. */
export const BURST_PAUSE_EMPTY = 550
export const BURST_PAUSE_Q1 = 420
export const BURST_PAUSE_Q2 = 320
export const BURST_PAUSE_Q3 = 260

/** Bot/opponent burst pause (ms) after a burst completes at each burst reserve tier. */
export const BOT_BURST_PAUSE_EMPTY = 750
export const BOT_BURST_PAUSE_Q1 = 650
export const BOT_BURST_PAUSE_Q2 = 550
export const BOT_BURST_PAUSE_Q3 = 500
export const BOT_BURST_PAUSE_Q4 = 450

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

// ── Collision radii. They are lengths: divide by the radius of the world for an angle. ──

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

/** A new opponent's ship comes in this close to a person, in radians: on the same side of the globe. */
export const ARENA_COMPANY_RANGE = 60 * DEG_TO_RAD

/** Worlds smaller than this radius show a large share of the globe, so spawning keeps safe clearance instead of forcing off-screen placement. */
export const SMALL_WORLD_RADIUS = 4.5

/** On small worlds, new opponents stay within this angle of a person (radians) so they do not cluster on the far side. */
export const SMALL_WORLD_COMPANY_ANGLE = 80 * DEG_TO_RAD

/** Minimum safe clearance between a newly spawned rock or opponent ship and any existing ship, in radians of Home. */
export const SAFE_SPAWN_ROOM = 10 * DEG_TO_RAD

/**
 * What an opponent fires does people harm only when it was this close to one of them, in radians. It is a little less than
 * what a wide window shows up and down, so a person sees who shoots.
 */
export const ARENA_GUN_RANGE = 11 * DEG_TO_RAD

/** A game in the arena always has this many rounds, whoever wins them. */
export const ARENA_ROUNDS = 3

/** Time in milliseconds that the player's new ship waits before a round begins. */
export const ROUND_COUNTDOWN = 1000 * 3

// ── Rocks on the globe ───────────────────────────────────────────────────────

/** How much rock is on the globe, counted in large ones, if nobody asks for another amount. */
export const GLOBE_ROCKS = 32

/** Small pieces make up this share of the rock on the globe at most. More is a world of crumbs. */
export const GLOBE_SMALL_SHARE = 1 / 3

/** Each minute that a person lives alone in the arena brings so many times the rock that the round began with. */
export const ALONE_ROCK_GROWTH = 1

/** It never gets fuller than this, or a new ship would be lost before anybody can fly it. */
export const ALONE_MOST_ROCKS = 160
