// A whole arena, and what happens to everybody in it. `heroes.mjs` prints a table of it.
import { MOVING, STEP } from './flight.mjs'
import { engine, rule } from './pilots.mjs'

const PERSON = 'player-1'
/** One arena game with endless ships for everybody. `pilots(i)` makes opponent `i`, and `person` flies the person's ship. */
export const arena = (
  seed,
  opponents,
  pilots,
  person = rule,
  seconds = 180
) => {
  const game = engine.createGame({ seed, useFastThrust: true }),
    { state, rng } = game
  engine.startArena(state, PERSON, opponents, rng)
  state.players.get(PERSON).lives = 1e9
  const ids = [...state.players.keys()],
    flies = new Map(
      ids.map((id, i) => [id, (i === 0 ? person : pilots(i - 1))(game)])
    ),
    all = Object.fromEntries(
      ids.map((id) => [
        id,
        {
          air: 0,
          moving: 0,
          kills: 0,
          prey: 0,
          deaths: 0,
          rock: 0,
          shot: 0,
          shotByPerson: 0,
          crash: 0,
        },
      ])
    )
  const owner = (e) =>
      state[e.type === 'bullet' ? 'bullets' : 'ships'].get(e.id)?.playerId,
    hooks = {
      onCollision: (a, b, type) => {
        const dies = (id, why) => {
          all[id].deaths++
          all[id][why]++
        }
        if (type === 'ship-ship') {
          dies(owner(a), 'crash')
          dies(owner(b), 'crash')
        } else if (type === 'bullet-ship') {
          const by = owner(a),
            to = owner(b)
          dies(to, 'shot')
          if (by === PERSON) all[to].shotByPerson++
          all[by].kills++
          if (to === PERSON) all[by].prey++
        } else if (type !== 'bullet-rock')
          dies(owner(a.type === 'ship' ? a : b), 'rock')
      },
    },
    inputs = {}
  for (let t = 0; t < (seconds * 1000) / STEP; t++) {
    for (const [id, pilot] of flies) {
      inputs[id] = pilot.fly(state, id)
      const ship = state.ships.get(state.players.get(id).shipId)
      if (ship === undefined) continue
      all[id].air += STEP / 60000
      if (ship.angularVelocity.length() >= MOVING * engine.MAX_SPEED)
        all[id].moving += STEP / 60000
    }
    game.tick(inputs, STEP, hooks)
  }
  return { person: all[PERSON], others: ids.slice(1).map((id) => all[id]) }
}
/** Rates per minute in the air. */
export const rates = (list) => {
  const t = (k) => list.reduce((s, x) => s + x[k], 0),
    air = t('air'),
    r = {
      life: (60 * air) / Math.max(1, t('deaths')),
      moving: t('moving') / air,
    }
  for (const k of [
    'kills',
    'prey',
    'deaths',
    'rock',
    'shot',
    'shotByPerson',
    'crash',
  ])
    r[k] = t(k) / air
  return r
}
