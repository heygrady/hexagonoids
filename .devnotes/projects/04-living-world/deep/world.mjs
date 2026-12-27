// A world where many pilots fly at once, all over the globe. That is what the arena becomes, and it is cheap to train in:
// each step of the world is a step for every ship in it.
import { engine } from '../../03-hexagonoids-training/pilots.mjs'

export const STEP = 33
/** Before a pilot without points is out of time, in seconds, when a world has hunger. */
const NEAR_DOT = Math.cos((14 / 180) * Math.PI)
const MOVING_SPEED = 0.2
/** In milliseconds. The finger of a pilot can press the button again after 1200. */
const BURST_PAUSE = 1500

const newFlight = () => ({
  hits: [],
  shotsFired: 0,
  /** The most shots that came less than `BURST_PAUSE` after the last one. */
  longestBurst: 0,
  /** Milliseconds in the air, in motion, and in motion with another ship within 14 degrees. */
  timeAlive: 0,
  timeMoving: 0,
  timeNearShips: 0,
  crashes: 0,
  /** How many of them were into a rock. */
  intoRocks: 0,
  /** Why it ended: 'crashed', 'starved' or 'time'. */
  end: undefined,
})

/**
 * Lets pilots fly in one world until each had its flight. Every pilot of `queue` gets a seat when one is free, so the world
 * stays full until the queue is empty. Returns what each of them did, in the same order. A pilot is made for the game:
 * `create(game)`.
 *
 * A flight ends after `ships` crashes, after `maxSeconds` in the air, or after `hunger` seconds without a hit.
 * `world` is the name of a world, and without it they fly on Home. `residents` pilots are always there and have no flight of their own.
 */
export const live = (
  queue,
  seed,
  {
    seats = 10,
    residents = [],
    ships = 1,
    maxSeconds = 120,
    hunger = Number.POSITIVE_INFINITY,
    rocks,
    world,
    onHit,
  } = {}
) => {
  const game = engine.createGame({
    seed,
    ...(world !== undefined && { world: engine.worldOf(world) }),
    useFastThrust: true,
  })
  const { state, rng } = game
  engine.startOverseer(state, 'player-1', seats, rng, rocks)
  const flights = queue.map(newFlight)
  let next = 0
  let steps = 0
  const table = Array.from({ length: seats }, (_, i) => {
    const id = `opponent-${i + 1}`
    const create = residents[i]
    if (create !== undefined) return { id, pilot: create(game) }
    return { id, pilot: undefined, flight: undefined, ended: true }
  })
  const byId = new Map(table.map((seat) => [seat.id, seat]))
  /** The next pilot takes the seat when its ship comes in. Until then, shots in the air count for the last one. */
  const sitDown = (seat) => {
    const index = next++
    seat.pilot = queue[index](game)
    seat.flight = flights[index]
    seat.fedAt = 0
    seat.firedAt = null
    seat.ended = false
  }
  const stop = (seat, why) => {
    seat.flight.end = why
    seat.ended = true
    const player = state.players.get(seat.id)
    if (player.alive) {
      state.ships.delete(player.shipId)
      player.alive = false
      player.shipId = null
      player.diedAt = state.now
      player.leftPressedAt = null
      player.rightPressedAt = null
      player.thrustPressedAt = null
    }
  }
  const hooks = {
    onScoreChanged: (id, _score, points) => {
      const seat = byId.get(id)
      if (seat?.flight === undefined) return
      const ship = state.ships.get(state.players.get(id).shipId)
      const speed =
        ship === undefined
          ? seat.speed
          : ship.angularVelocity.length() / engine.MAX_SPEED
      const what = points === engine.ARENA_KILL_VALUE ? 'ship' : 'rock'
      seat.flight.hits.push({ what, points, speed })
      seat.fedAt = seat.flight.timeAlive
      onHit?.(id, what)
    },
    onCollision: (a, b, type) => {
      if (type !== 'ship-rock') return
      const ship = state.ships.get(a.type === 'ship' ? a.id : b.id)
      const seat = byId.get(ship?.playerId)
      if (seat?.flight !== undefined && !seat.ended) seat.flight.intoRocks++
    },
    onPlayerDied: (id) => {
      const seat = byId.get(id)
      if (seat?.flight === undefined || seat.ended) return
      if (++seat.flight.crashes === ships) seat.leaves = 'crashed'
    },
  }
  const inputs = {}
  while (true) {
    let busy = false
    for (const seat of table) {
      const player = state.players.get(seat.id)
      if (player === undefined) continue
      const ship =
        player.shipId == null ? undefined : state.ships.get(player.shipId)
      if (seat.ended === true && ship !== undefined) {
        if (next < queue.length) sitDown(seat)
        else {
          // Nobody is left to fly it.
          state.ships.delete(ship.id)
          state.players.delete(seat.id)
          delete inputs[seat.id]
          continue
        }
      }
      if (seat.pilot === undefined) {
        busy ||= next < queue.length
        continue
      }
      if (seat.flight !== undefined && !seat.ended) busy = true
      inputs[seat.id] = seat.pilot.fly(state, seat.id)
      const { flight } = seat
      if (ship === undefined || flight === undefined || seat.ended) continue
      seat.speed = ship.angularVelocity.length() / engine.MAX_SPEED
      flight.timeAlive += STEP
      if (seat.speed >= MOVING_SPEED) flight.timeMoving += STEP
      if (ship.firedAt !== seat.firedAt) {
        seat.firedAt = ship.firedAt
        if (ship.firedAt != null) {
          flight.shotsFired++
          const pause = ship.firedAt - (seat.lastShot ?? -BURST_PAUSE)
          seat.burst = pause < BURST_PAUSE ? seat.burst + 1 : 1
          seat.lastShot = ship.firedAt
          flight.longestBurst = Math.max(flight.longestBurst, seat.burst)
        }
      }
      if (flight.timeAlive >= 1000 * maxSeconds) stop(seat, 'time')
      else if (flight.timeAlive - seat.fedAt >= 1000 * hunger)
        stop(seat, 'starved')
    }
    busy ||= next < queue.length
    if (!busy) break
    game.tick(inputs, STEP, hooks)
    steps++
    for (const seat of table) {
      if (seat.leaves === undefined) continue
      const why = seat.leaves
      seat.leaves = undefined
      stop(seat, why)
    }
  }
  // What is still in the air belongs to them too.
  for (let i = 0; i < 45; i++) game.tick({}, STEP, hooks)
  return { flights, steps }
}
/** Whether another ship is that near. */
export const hasCompany = ({ ships }, ship) => {
  for (const other of ships.values())
    if (
      other !== ship &&
      other.x * ship.x + other.y * ship.y + other.z * ship.z > NEAR_DOT
    )
      return true
  return false
}
