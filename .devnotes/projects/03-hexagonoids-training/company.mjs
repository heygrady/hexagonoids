// node company.mjs [--seeds 1,2,3] [--goals miner,hunter,generalist] [--games 20] [--opponents 4] [--person slow]
//                  [--seconds 180] <time> ...
// What a person sees of the other ships: how often one is on the screen and for how long, and who shoots from where.
// The arguments are those of `heroes.mjs`. A <time> can also be `new`, for pilots that are as old as the game. The person is a
// rule-based pilot, or `slow`: one that cruises and never shoots.
import { fleetAt } from './fleet.mjs'
import { STEP } from './flight.mjs'
import { engine, env, mean, rule } from './pilots.mjs'
import { createScreen } from './screen.mjs'

const PERSON = 'player-1'
/** The ships of an opponent before its points go back to 0. */
const SHIPS = engine.PLAYER_STARTING_LIVES + 1
const DEG = Math.PI / 180

/** Flies a third of the top speed, turns a little every few seconds, and never shoots. */
export const slow = ({ rng }) => {
  let turn = 0
  let until = 0
  return {
    fly: (state, id) => {
      const ship = state.ships.get(state.players.get(id).shipId)
      if (ship === undefined)
        return { left: false, right: false, thrust: false, fire: false }
      if (state.now >= until) {
        turn = turn === 0 ? Math.sign(rng.gen() - 0.5) : 0
        until = state.now + (turn === 0 ? 2000 : 200) * (0.5 + rng.gen())
      }
      return {
        left: turn < 0,
        right: turn > 0,
        thrust: ship.angularVelocity.length() < engine.MAX_SPEED / 3,
        fire: false,
      }
    },
  }
}

const angle = (a, b) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))
/** Where a thing is after so many seconds, if nothing changes. */
const later = ({ x, y, z, angularVelocity: w }, seconds) => {
  const speed = w.length()
  if (speed === 0) return { x, y, z }
  const [ax, ay, az] = [w.x / speed, w.y / speed, w.z / speed]
  const [cos, sin] = [Math.cos(speed * seconds), Math.sin(speed * seconds)]
  const along = (ax * x + ay * y + az * z) * (1 - cos)
  return {
    x: x * cos + (ay * z - az * y) * sin + ax * along,
    y: y * cos + (az * x - ax * z) * sin + ay * along,
    z: z * cos + (ax * y - ay * x) * sin + az * along,
  }
}
/** How close a bullet gets to a thing while it flies, in degrees. */
const misses = (bullet, thing) => {
  let closest = Number.POSITIVE_INFINITY
  for (let i = 0; i <= 12; i++) {
    const seconds = ((i / 12) * engine.BULLET_LIFETIME) / 1000
    closest = Math.min(
      closest,
      angle(later(bullet, seconds), later(thing, seconds))
    )
  }
  return closest / DEG
}

/** One game. `pilots(i)` makes opponent `i`. */
export const company = (seed, opponents, pilots, person, seconds = 180) => {
  const game = engine.createGame({ seed, useFastThrust: true })
  const { state, rng } = game
  const screen = createScreen()
  engine.startArena(state, PERSON, opponents, rng)
  state.players.get(PERSON).lives = 1e9
  const ids = [...state.players.keys()]
  const flies = ids.map((id, i) => [
    id,
    (i === 0 ? person : pilots(i - 1))(game),
  ])
  const shipOf = (id) => state.ships.get(state.players.get(id).shipId)
  screen.start(shipOf(PERSON))

  const r = {
    minutes: seconds / 60,
    air: 0,
    deaths: 0,
    /** Opponents that a person sees explode, and those that died before their first visit. */
    seenDeaths: 0,
    neverSeen: 0,
    /** What the opponents died of. */
    byRock: 0,
    byShip: 0,
    byPerson: 0,
    personAir: 0,
    personDeaths: 0,
    /** Minutes with somebody on the screen, and in how many visits. */
    company: 0,
    visits: [],
    /** Seconds until a person sees the first opponent. */
    first: seconds,
    /** Medium and large rocks on the screen, once a second. */
    rocks: [],
    /** How fast a ship flies towards the nearest other ship, when that is out of reach. */
    chase: [],
    /** What opponents get in all, and what each of them has when its four ships are gone. */
    points: 0,
    turns: [],
    /** The points on the board, once a second from the first half minute on, and the highest of them. */
    board: [],
    leader: [],
    /** Hits by opponents. */
    rockHits: 0,
    shipHits: 0,
    shots: 0,
    atSomething: 0,
    hits: 0,
    hitsUnseen: 0,
  }
  const board = new Map(ids.slice(1).map((id) => [id, { points: 0, ships: 0 }]))
  const visit = new Map()
  const met = new Set()
  let visits = 0
  /** The speed at which a ship flies towards another thing by itself, in degrees a second. */
  const towards = (ship, { x, y, z }) => {
    const w = ship.angularVelocity
    const closing =
      w.x * (ship.y * z - ship.z * y) +
      w.y * (ship.z * x - ship.x * z) +
      w.z * (ship.x * y - ship.y * x)
    return closing / Math.sin(angle(ship, { x, y, z })) / DEG
  }
  const shots = new Map()
  const endVisit = (id) => {
    if (visit.has(id)) r.visits.push(visit.get(id))
    visit.delete(id)
  }
  const hooks = {
    ...screen.hooks,
    onScoreChanged: (id, _score, points) => {
      if (id === PERSON) return
      board.get(id).points += points
      r.points += points
      if (points === engine.ARENA_KILL_VALUE) r.shipHits++
      else r.rockHits++
    },
    onPlayerDied: (id) => {
      if (id === PERSON) return
      const mine = board.get(id)
      if (++mine.ships % SHIPS !== 0) return
      r.turns.push(mine.points)
      mine.points = 0
    },
    onCollision: (a, b, type) => {
      if (
        type !== 'bullet-ship' &&
        type !== 'ship-rock' &&
        type !== 'ship-ship'
      )
        return
      for (const { type: kind, id } of [a, b]) {
        if (kind !== 'ship') continue
        const owner = state.ships.get(id)?.playerId
        if (owner !== PERSON) {
          r.deaths++
          if (screen.shows(state.ships.get(id))) r.seenDeaths++
          if (!met.has(id)) r.neverSeen++
          const bullet = a.type === 'bullet' ? a : b
          if (type === 'ship-rock') r.byRock++
          else if (type === 'ship-ship') r.byShip++
          else if (state.bullets.get(bullet.id)?.playerId === PERSON)
            r.byPerson++
          continue
        }
        r.personDeaths++
        const shot = shots.get(a.type === 'bullet' ? a.id : b.id)
        if (type !== 'bullet-ship' || shot === undefined) continue
        r.hits++
        if (!shot.seen) r.hitsUnseen++
      }
    },
  }

  const inputs = {}
  for (let t = 0; t < (seconds * 1000) / STEP; t++) {
    for (const [id, pilot] of flies) inputs[id] = pilot.fly(state, id)
    game.tick(inputs, STEP, hooks)
    const own = shipOf(PERSON)
    if (own !== undefined) {
      screen.move(own, STEP)
      r.personAir += STEP / 60000
    }

    let seen = 0
    for (const id of ids.slice(1)) {
      const ship = shipOf(id)
      if (ship === undefined) {
        endVisit(id)
        continue
      }
      r.air += STEP / 60000
      if (t % 10 === 0) {
        let way = Number.POSITIVE_INFINITY
        let target
        for (const other of state.ships.values()) {
          if (other === ship || angle(ship, other) >= way) continue
          way = angle(ship, other)
          target = other
        }
        // Out of reach of its gun, does it go there?
        if (way > 16 * DEG && way < 90 * DEG)
          r.chase.push(towards(ship, target))
      }
      if (screen.shows(ship)) {
        seen++
        if (visits === 0) r.first = (t * STEP) / 1000
        visits++
        met.add(ship.id)
        visit.set(id, (visit.get(id) ?? 0) + STEP / 1000)
      } else endVisit(id)
    }
    if (seen > 0) r.company += STEP / 60000
    if (t % 30 === 0 && t * STEP > 30_000) {
      const points = [...board.values()].map((x) => x.points)
      r.board.push(...points)
      r.leader.push(Math.max(...points))
    }
    if (t % 30 === 0 && own !== undefined) {
      let rocks = 0
      for (const rock of state.rocks.values())
        if (rock.size > 0 && screen.shows(rock)) rocks++
      r.rocks.push(rocks)
    }

    for (const bullet of state.bullets.values()) {
      if (shots.has(bullet.id)) continue
      const shooter = shipOf(bullet.playerId) ?? bullet
      const shot = { seen: screen.shows(shooter) }
      shots.set(bullet.id, shot)
      if (bullet.playerId === PERSON) continue
      r.shots++
      const near = (thing, radius) => misses(bullet, thing) < radius + 3
      const isAtSomething =
        [...state.ships.values()].some(
          (x) => x.playerId !== bullet.playerId && near(x, 0)
        ) ||
        [...state.rocks.values()].some((x) => near(x, [1.5, 3, 6][x.size] ?? 0))
      if (isAtSomething) r.atSomething++
    }
  }
  for (const id of ids) endVisit(id)
  return r
}

const middle = (list, part = 0.5) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length * part)] ?? 0
const n = (x, digits = 0) => x.toFixed(digits)
const p = (x) => `${n(100 * x)}%`

/** What to print about all games together, by the title of the column. */
const COLUMNS = {
  'points a minute': (t) => n(t('points') / t('air')),
  'points of four ships: median': (t, all) => n(middle(all('turns'))),
  mean: (t) => n((SHIPS * t('points')) / Math.max(1, t('deaths'))),
  'best tenth': (t, all) => n(middle(all('turns'), 0.9)),
  'on the board: median': (t, all) => n(middle(all('board'))),
  'nothing yet': (t, all) =>
    p(all('board').filter((x) => x === 0).length / all('board').length),
  'the leader, median': (t, all) => n(middle(all('leader'))),
  'rocks a minute': (t) => n(t('rockHits') / t('air'), 1),
  'ships a minute': (t) => n(t('shipHits') / t('air'), 2),
  'on screen': (t) => p(t('company') / t('minutes')),
  'a visit': (t, all) => `${n(middle(all('visits')), 1)} s`,
  'visits a minute': (t, all) => n(all('visits').length / t('minutes')),
  'under 1 s': (t, all) =>
    p(all('visits').filter((x) => x < 1).length / all('visits').length),
  'a ship shoots': (t) => `${n(t('shots') / t('air'))} a minute`,
  'at something': (t) => p(t('atSomething') / t('shots')),
  'hits on the person': (t) => `${n(t('hits') / t('minutes'), 1)} a minute`,
  'from off screen': (t) => p(t('hitsUnseen') / Math.max(1, t('hits'))),
  'a ship lives': (t) => `${n((60 * t('air')) / Math.max(1, t('deaths')))} s`,
  'dies of a rock': (t) => p(t('byRock') / t('deaths')),
  'of a crash': (t) => p(t('byShip') / t('deaths')),
  'of the person': (t) => p(t('byPerson') / t('deaths')),
  'before a visit': (t) => p(t('neverSeen') / t('deaths')),
  'explosions on screen': (t) =>
    `${n(t('seenDeaths') / t('minutes'), 1)} a minute`,
  'the person lives': (t) =>
    `${n((60 * t('personAir')) / Math.max(1, t('personDeaths')))} s`,
  'flies to the nearest ship at': (t, all) => `${n(mean(all('chase')), 1)}°/s`,
  'medium or large rocks on screen': (t, all) => n(mean(all('rocks')), 1),
  'the same, in six parts of the game': (t, all, games) =>
    Array.from({ length: 6 }, (_, k) => {
      const part = games.flatMap(({ rocks }) =>
        rocks.slice((k * rocks.length) / 6, ((k + 1) * rocks.length) / 6)
      )
      return n(mean(part), 1)
    }).join(' '),
  'first opponent, median': (t, all) => `${n(middle(all('first')), 1)} s`,
  'in 8 of 10 games': (t, all) =>
    [0.1, 0.9].map((x) => n(middle(all('first'), x), 1)).join(' to '),
}

const describe = (games) => {
  const total = (key) => games.reduce((sum, game) => sum + game[key], 0)
  const all = (key) => games.flatMap((game) => game[key])
  return Object.values(COLUMNS).map((column) => column(total, all, games))
}

/** A table: for each name the games of each seed. */
export const print = (names, played) => {
  const results = played.map((runs) => [runs.flat(), ...runs].map(describe))
  console.log(
    `${''.padEnd(36)}${names.map((name) => name.padEnd(31)).join('')}each seed`
  )
  for (const [i, title] of Object.keys(COLUMNS).entries()) {
    const together = results.map(([all]) => all[i].padEnd(31)).join('')
    const each = results
      .map(([, ...runs]) => runs.map((run) => run[i]).join(', '))
      .join(' | ')
    console.log(`${title.padEnd(36)}${together}${each}`)
  }
}

if (import.meta.main) {
  const words = process.argv.slice(2)
  const option = (name, value) => {
    const i = words.indexOf(`--${name}`)
    return i < 0 ? value : words.splice(i, 2)[1]
  }
  const seeds = option('seeds', '1,2,3').split(',')
  const goals = option('goals', 'miner,hunter,generalist').split(',')
  const games = Number(option('games', 20))
  const opponents = Number(option('opponents', 4))
  const seconds = Number(option('seconds', 180))
  const person = option('person', 'rule') === 'slow' ? slow : rule

  const results = words.map((time) => {
    return seeds.map((seed) => {
      const at = (when) =>
        time === 'rule' ? [] : fleetAt(seed, when, goals).heroes
      const always = time === 'new' ? undefined : at(time)
      let turn = 0
      const pick = ({ now }) => {
        const heroes = always ?? at(`${now / 1000}@6`)
        return heroes[turn++ % heroes.length]
      }
      return Array.from({ length: games }, (_, i) =>
        company(
          `company-${seed}-${i}`,
          opponents,
          () => (game) =>
            env.createHeroPilot(() => pick(game.state), rule(game), game),
          person,
          seconds
        )
      )
    })
  })
  print(words, results)
}
