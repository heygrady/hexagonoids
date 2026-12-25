// One game without the bookkeeping of simulateGame. The same seed gives the same game and the same points.
import { engine } from './pilots.mjs'
const ID = 'player-1'
/** lives: ships after the first one (the game gives 3). limit: ticks. */
export const fly = (
  agent,
  executor,
  seed,
  { limit = 18000, lives, dtMs = 33, from } = {}
) => {
  const game = from
    ? from(seed)
    : engine.createGame({ seed, useFastThrust: true })
  const { state, rng } = game
  if (!from) engine.startPlayer(state, ID, rng)
  const player = state.players.get(ID)
  if (lives !== undefined) player.lives = lives
  const start = player.score,
    context = { rng, memory: {}, executor, spatialQueries: game },
    inputs = {}
  let moving = 0,
    shots = 0,
    firedAt = null,
    before = player.score
  let tick = 0,
    deaths = 0,
    alive = 0,
    thrust = 0,
    fire = 0,
    left = 0,
    right = 0,
    was = player.alive
  for (; tick < limit && state.endedAt == null; tick++) {
    const i = agent(state, ID, context)
    if (player.alive) {
      alive++
      if (i.thrust) thrust++
      if (i.fire) fire++
      if (i.left) left++
      if (i.right) right++
    }
    inputs[ID] = i
    game.tick(inputs, dtMs)
    const ship =
      player.shipId == null ? undefined : state.ships.get(player.shipId)
    if (ship && ship.firedAt !== firedAt) {
      firedAt = ship.firedAt
      if (firedAt != null) shots++
    }
    if (player.score !== before) {
      if (ship && ship.angularVelocity.length() >= 0.2 * engine.MAX_SPEED)
        moving += player.score - before
      before = player.score
    }
    if (was && !player.alive) {
      deaths++
    }
    was = player.alive
  }
  if (!player.alive) game.landShots(dtMs)
  return {
    shots,
    moving,
    points: player.score - start,
    ticks: tick,
    deaths,
    alive,
    thrust,
    fire,
    left,
    right,
  }
}
