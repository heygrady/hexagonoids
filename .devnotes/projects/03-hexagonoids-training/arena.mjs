// node arena.mjs "<experiment>/<condition>" ... [--opponents 4] [--games 40] [--still]
// What a person meets in the arena. The rule-based pilot takes the person's place, because it makes about as many points
// in Play as the owner of the game. With --still it is a gun that never moves. All its opponents are of one kind: rule-based, or champions of the runs of a condition.
import { engine, rule, still } from './pilots.mjs'
import { load, pilot } from './train.mjs'
const STEP = 33,
  PERSON = 'player-1'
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
      if (state.players.get(id).alive) all[id].air += STEP / 60000
    }
    game.tick(inputs, STEP, hooks)
  }
  return { person: all[PERSON], others: ids.slice(1).map((id) => all[id]) }
}
/** Rates per minute in the air. */
export const rates = (list) => {
  const t = (k) => list.reduce((s, x) => s + x[k], 0),
    air = t('air'),
    r = { life: (60 * air) / Math.max(1, t('deaths')) }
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
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const words = process.argv.slice(2),
    option = (name, value) => {
      const i = words.indexOf(`--${name}`)
      return i < 0 ? value : +words.splice(i, 2)[1]
    },
    never = words.indexOf('--still'),
    person = never < 0 ? rule : still['holds fire, never moves']
  if (never >= 0) words.splice(never, 1)
  const opponents = option('opponents', 4),
    games = option('games', 40),
    conditions = words,
    f = (x) => x.toFixed(2).padStart(6)
  console.log(
    `${'a minute in the air'.padEnd(40)}the person: life  kills  deaths  shot  rock crash | an opponent: life  kills  of these the person  deaths  rock  shot crash`
  )
  const show = (name, pilots) => {
    const all = Array.from({ length: games }, (_, i) =>
        arena(`arena-${i}`, opponents, (n) => pilots(i, n), person)
      ),
      p = rates(all.map((x) => x.person)),
      o = rates(all.flatMap((x) => x.others))
    console.log(
      `${name.padEnd(48)}${p.life.toFixed(0).padStart(6)} s${f(p.kills)} ${f(p.deaths)}${f(p.shot)}${f(p.rock)}${f(p.crash)} | ${o.life.toFixed(0).padStart(12)} s${f(o.kills)} ${f(o.prey)} ${f(o.deaths)}${f(o.rock)}${f(o.shot)}${f(o.crash)}`
    )
  }
  show('rule-based', () => rule)
  const everybody = []
  for (const condition of conditions) {
    const [experiment, name] = condition.split('/'),
      pilots = (await load(experiment, name)).map((executor) =>
        pilot(executor.o, executor)
      )
    show(condition, (i, n) => pilots[(i + n) % pilots.length])
    everybody.push(pilots)
  }
  // Every game has pilots of all the conditions.
  if (everybody.length > 1)
    show('all of them together', (i, n) => {
      const pilots = everybody[(i + n) % everybody.length]
      return pilots[i % pilots.length]
    })
}
