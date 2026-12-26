// One flight of one pilot, in Play or in the arena, and what a person would notice about it.
import { engine, rule } from './pilots.mjs'
/** Milliseconds of a step. */
export const STEP = 33
const { MAX_SPEED } = engine
/** Faster than this share of the top speed counts as moving. */
export const MOVING = 0.2
const PERSON = 'player-1'
/**
 * `create(game)` makes the pilot. `others` is the number of other ships: 0 is a game of Play. With others the pilot
 * comes in as an opponent does. The first of the others takes the place of the person, and is a rule-based
 * pilot unless `person(game)` makes another one. The flight ends with the pilot's first crash, or after `seconds`.
 * With `lives: true` it goes on after a crash until the time is up. `worth(delta, speed)` weighs points, and the speed
 * is a share of the top speed.
 */
export const fly = (
  create,
  seed,
  {
    others = 0,
    seconds = 600,
    lives = false,
    person,
    rival,
    worth = (delta) => delta,
    trace,
  } = {}
) => {
  const game = engine.createGame({ seed, useFastThrust: true }),
    { state, rng } = game,
    me = others > 0 ? 'opponent-1' : PERSON,
    pilots = new Map([[me, create(game)]])
  if (others > 0) {
    engine.startArena(state, PERSON, others, rng)
    // The person never runs out of ships, so the game goes on.
    state.players.get(PERSON).lives = 1e9
    pilots.set(PERSON, (person ?? rule)(game))
    for (let i = 2; i <= others; i++)
      pilots.set(`opponent-${i}`, (rival ?? rule)(game))
  } else engine.startPlayer(state, PERSON, rng)
  const player = state.players.get(me)
  if (others === 0) player.lives = lives ? 1e9 : 0
  const r = {
      ticks: 0,
      frames: 0,
      points: 0,
      // What the points are worth for the goal.
      worth: 0,
      kills: 0,
      rocks: 0,
      deaths: 0,
      shots: 0,
      hits: 0,
      moving: 0,
      speed: 0,
      thrust: 0,
      fire: 0,
      turning: 0,
      presses: 0,
      reversals: 0,
    },
    speedNow = () => {
      const ship = state.ships.get(player.shipId)
      return ship ? ship.angularVelocity.length() / MAX_SPEED : last
    }
  let last = 0,
    side = 0,
    firedAt = null,
    down = {}
  const hooks = {
    onScoreChanged: (id, _score, delta) => {
      if (id !== me) return
      r.points += delta
      r.hits++
      r.worth += worth(delta, speedNow())
      if (delta === engine.ARENA_KILL_VALUE) r.kills++
      else r.rocks += delta
    },
  }
  const limit = Math.round((seconds * 1000) / STEP),
    inputs = {}
  let was = player.alive
  for (; r.ticks < limit && state.endedAt == null; r.ticks++) {
    for (const [id, pilot] of pilots) inputs[id] = pilot.fly(state, id)
    const i = inputs[me]
    if (player.alive) {
      r.frames++
      const v = (last = speedNow())
      r.speed += v
      if (v >= MOVING) r.moving++
      if (i.thrust) r.thrust++
      if (i.fire) r.fire++
      const now = i.left === i.right ? 0 : i.left ? -1 : 1
      if (now !== 0) {
        r.turning++
        if (side !== 0 && now !== side) r.reversals++
        side = now
      }
      for (const k in i) if (i[k] && !down[k]) r.presses++
      down = { ...i }
      trace?.(state, player, i)
    }
    game.tick(inputs, STEP, hooks)
    const ship = state.ships.get(player.shipId)
    if (ship && ship.firedAt !== firedAt) {
      firedAt = ship.firedAt
      if (firedAt != null) r.shots++
    }
    if (was && !player.alive) {
      r.deaths++
      if (!lives) break
    }
    was = player.alive
  }
  if (!player.alive && !lives) game.landShots(STEP, hooks)
  return r
}
/** All flights together. Shares are of the time in the air. */
export const sumUp = (flights) => {
  const t = (k) => flights.reduce((s, f) => s + f[k], 0),
    n = flights.length,
    seconds = (t('frames') * STEP) / 1000
  return {
    points: t('points') / n,
    seconds: seconds / n,
    life: seconds / Math.max(1, t('deaths')),
    killsMinute: (60 * t('kills')) / seconds,
    deathsMinute: (60 * t('deaths')) / seconds,
    pointsMinute: (60 * t('points')) / seconds,
    moving: t('moving') / t('frames'),
    speed: t('speed') / t('frames'),
    hits: t('hits') / Math.max(1, t('shots')),
    shotsMinute: (60 * t('shots')) / seconds,
    fire: t('fire') / t('frames'),
    thrust: t('thrust') / t('frames'),
    turning: t('turning') / t('frames'),
    presses: t('presses') / seconds,
    reversals: t('reversals') / seconds,
    ticks: t('ticks') / n,
  }
}
export const row = (name, s) =>
  [
    name.padEnd(44),
    `${s.points.toFixed(0).padStart(6)} pts`,
    `life ${s.life.toFixed(0).padStart(4)} s`,
    `kills ${s.killsMinute.toFixed(2)}/min`,
    `moving ${(100 * s.moving).toFixed(0).padStart(3)}%`,
    `speed ${s.speed.toFixed(2)}`,
    `hits ${(100 * s.hits).toFixed(0).padStart(3)}%`,
    `shots ${s.shotsMinute.toFixed(0).padStart(3)}/min`,
    `thrust ${(100 * s.thrust).toFixed(0)}%`,
    `fire ${(100 * s.fire).toFixed(0)}%`,
    `turns ${(100 * s.turning).toFixed(0)}%`,
    `back and forth ${s.reversals.toFixed(2)}/s`,
    `presses ${s.presses.toFixed(1)}/s`,
  ].join('  ')
