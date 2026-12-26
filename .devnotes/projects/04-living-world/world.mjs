// node world.mjs [--seeds 1,2] [--at g200] [--ships 10,20,30] [--rocks 20,32,48] [--minutes 60] [--me cruise] [--mode overseer]
// What happens in the living world, without a page. How full my screen is on my way, and how the pilots live. The heroes
// come from `learn.mjs` in project 03, so train those first: `node learn.mjs 1 g200`. `--at rule` lets rule-based pilots fly.
// `--mode arena` lets the pilots see me. I cannot crash there either, except with `--mortal`. I fly in one of these ways:
// - `cruise`: a third of the top speed, a turn now and then, no shots. `fast` is the same at full thrust.
// - `rule`: the rule-based pilot, which hunts and shoots. `still` is the same without thrust, so I clear one place.
import { fleetAt } from '../03-hexagonoids-training/fleet.mjs'
import { engine, env, rule } from '../03-hexagonoids-training/pilots.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const list = (text) => text.split(',').map(Number)
const seeds = option('seeds', '1,2').split(',')
const at = option('at', 'g200')
const minutes = Number(option('minutes', 60))
const shipCounts = list(option('ships', '10,20,30'))
const levels = list(option('rocks', '20,32,48'))
const flown = option('me', 'cruise')
const mode = option('mode', 'overseer')
const mortal = words.includes('--mortal')
const goals = option('goals', 'miner,hunter,generalist').split(',')

const ME = 'player-1'
const STEP = 1000 / 30
const DEG = Math.PI / 180
/** What is within 16 degrees of a ship is on its screen. */
const SCREEN = Math.cos(16 * DEG)
/** In the corners of a wide window, one sees as far as this. */
const CORNER = Math.cos(29 * DEG)
/** Steps between two looks: half a second. */
const LOOK = 15
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z

const cruise = ({ rng }, topSpeed = engine.MAX_SPEED / 3) => {
  let turn = 0
  let until = 0
  return {
    fly: (state, id) => {
      const ship = state.ships.get(state.players.get(id).shipId)
      if (state.now >= until) {
        turn = turn === 0 ? Math.sign(rng.gen() - 0.5) : 0
        until = state.now + (turn === 0 ? 2000 : 200) * (0.5 + rng.gen())
      }
      const slow = ship.angularVelocity.length() < topSpeed
      return { left: turn < 0, right: turn > 0, thrust: slow, fire: false }
    },
  }
}

const still = (game) => {
  const pilot = rule(game)
  return {
    fly: (state, id) => ({ ...pilot.fly(state, id), thrust: false }),
  }
}
const FLIERS = {
  cruise,
  fast: (game) => cruise(game, engine.MAX_SPEED),
  rule,
  still,
}

/** Counts rocks on a screen, look by look, and the calm moments: three seconds or more with at most one. */
const createWatch = () => {
  const seconds = (LOOK * STEP) / 1000
  const w = { looks: 0, rocks: 0, few: 0, many: 0, most: 0, calm: [], busy: [] }
  let calm = 0
  let busy = 0
  w.see = (rocks) => {
    w.looks++
    w.rocks += rocks
    w.few += rocks <= 1
    w.many += rocks >= 8
    w.most = Math.max(w.most, rocks)
    if (rocks <= 1) {
      calm += seconds
      if (calm >= 3 && busy > 0) {
        w.busy.push(busy)
        busy = 0
      }
    } else {
      if (calm >= 3) w.calm.push(calm)
      else busy += calm
      busy += seconds
      calm = 0
    }
  }
  return w
}
const percentile = (list, share) =>
  list.length === 0
    ? Number.NaN
    : list.toSorted((a, b) => a - b)[
        Math.min(list.length - 1, Math.floor(list.length * share))
      ]
const f = (x, digits = 1) => x.toFixed(digits)
const describe = (watches) => {
  const sum = (key) => watches.reduce((s, w) => s + w[key], 0)
  const looks = sum('looks')
  const calm = watches.flatMap((w) => w.calm)
  const busy = watches.flatMap((w) => w.busy)
  const watched = (looks * LOOK * STEP) / 60000
  return `${f(sum('rocks') / looks)} rocks, at most one ${f((100 * sum('few')) / looks, 0)}%, 8 or more ${f((100 * sum('many')) / looks)}%, most ${Math.max(...watches.map((w) => w.most))}, calm ${f(calm.length / watched)}/min, between ${f(percentile(busy, 0.5), 0)} s and ${f(percentile(busy, 0.9), 0)} s`
}

const play = (seed, ships, rocks) => {
  const game = engine.createGame({ seed: `world-${seed}` })
  const { state, rng } = game
  const start = mode === 'arena' ? engine.startArena : engine.startOverseer
  start(state, ME, ships, rng, rocks)
  state.players.get(ME).lives = 1e9
  const { heroes } = at === 'rule' ? { heroes: [] } : fleetAt(seed, at, goals)
  let turn = 0
  const pick = () => heroes[turn++ % heroes.length]
  const me = FLIERS[flown](game)
  const pilots = engine.createOpponentPilots(() =>
    env.createHeroPilot(pick, rule(game), game)
  )

  const r = {
    mine: createWatch(),
    /** The same around the first five pilots, for each life. */
    theirs: createWatch(),
    air: 0,
    moving: 0,
    /** Looks at a pilot with another ship within 14 degrees, and all looks at pilots. */
    company: 0,
    looks: 0,
    shipsSeen: 0,
    /** Looks at which the overseer sees any ship, and ships that explode there. */
    withShip: 0,
    seenDeaths: 0,
    shots: 0,
    kills: 0,
    myDeaths: 0,
    myAir: 0,
    killsByMe: 0,
    byRock: 0,
    /** What the pilots make with rocks, and in all. */
    rockPoints: 0,
    points: 0,
    byShip: 0,
    lives: [],
    early: 0,
    bySize: [],
    bullets: 0,
    mostRocks: 0,
  }
  const bornAt = new Map()
  const shipOf = (id) => state.ships.get(state.players.get(id).shipId)
  const died = (id) => {
    const age = (state.now - bornAt.get(id)) / 1000
    r.lives.push(age)
    r.early += age < 4
  }
  const isMine = ({ id }) => state.ships.get(id)?.playerId === ME
  const hooks = {
    // Pilots see only what they can hit, so I am not made safe in any other way.
    verifyCollision: (a, b) => mortal || (!isMine(a) && !isMine(b)),
    isRockOnScreen: (point) => {
      const ship = shipOf(ME)
      return ship !== undefined && dot(ship, point) > CORNER
    },
    onPlayerRegenerated: (id) => bornAt.set(id, state.now),
    onPlayerDied: (id) => (id === ME ? r.myDeaths++ : died(id)),
    onScoreChanged: (id, _score, points) => {
      if (id === ME) return
      r.points += points
      if (points < engine.ARENA_KILL_VALUE) r.rockPoints += points
    },
    onCollision: (a, b, type) => {
      if (type === 'bullet-rock') return
      const lost = state.ships.get(a.type === 'ship' ? a.id : b.id)
      const mine = shipOf(ME)
      r.seenDeaths += mine !== undefined && dot(lost, mine) > SCREEN
      if (type === 'ship-ship') r.byShip += 2
      else if (type === 'ship-rock') r.byRock++
      else if (state.bullets.get(a.id).playerId === ME) r.killsByMe++
      else r.kills++
    },
  }
  const fired = new Map()
  for (let t = 0; t * STEP < minutes * 60000; t++) {
    const inputs = pilots(state)
    if (shipOf(ME) !== undefined) {
      inputs[ME] = me.fly(state, ME)
      r.myAir += STEP / 1000
    }
    game.tick(inputs, STEP, hooks)
    r.bullets = Math.max(r.bullets, state.bullets.size)
    r.mostRocks = Math.max(r.mostRocks, state.rocks.size)
    for (const ship of state.ships.values()) {
      if (ship.playerId === ME) continue
      r.air += STEP / 1000
      if (ship.angularVelocity.length() > 0.2 * engine.MAX_SPEED) {
        r.moving += STEP / 1000
      }
      if (ship.firedAt !== null && fired.get(ship.id) !== ship.firedAt) {
        r.shots++
        fired.set(ship.id, ship.firedAt)
      }
    }
    if (t % (30 * 60 * Math.max(1, minutes / 6)) === 0) {
      const sizes = [0, 0, 0]
      for (const { size } of state.rocks.values()) sizes[2 - size]++
      r.bySize.push(sizes)
    }
    if (t % LOOK !== 0) continue
    const around = (ship) => {
      let rocks = 0
      for (const rock of state.rocks.values()) rocks += dot(ship, rock) > SCREEN
      return rocks
    }
    const ship = shipOf(ME)
    if (ship === undefined) continue
    r.mine.see(around(ship))
    let seen = 0
    for (const other of state.ships.values()) {
      if (other === ship) continue
      seen += dot(ship, other) > SCREEN
      r.looks++
      let near = false
      for (const third of state.ships.values()) {
        if (third === other || third === ship) continue
        near ||= dot(other, third) > Math.cos(14 * DEG)
      }
      r.company += near
    }
    r.shipsSeen += seen
    r.withShip += seen > 0
    const first = state.ships.get(state.players.get('opponent-1').shipId)
    if (first !== undefined) r.theirs.see(around(first))
  }
  return r
}

for (const ships of shipCounts) {
  for (const rocks of levels) {
    const all = seeds.map((seed) => play(seed, ships, rocks))
    const sum = (key) => all.reduce((s, r) => s + r[key], 0)
    const lives = all.flatMap((r) => r.lives)
    const life = sum('air') / lives.length
    const each = all.map((r) => f(r.air / r.lives.length, 0)).join('/')
    console.log(
      `${mode} ${at}, ${ships} ships, rocks ${rocks}, ${seeds.length} x ${minutes} min, I fly: ${flown}
  I see          ${describe(all.map((r) => r.mine))}; ${f(sum('shipsSeen') / all.reduce((s, r) => s + r.mine.looks, 0), 2)} ships, any ${f((100 * sum('withShip')) / all.reduce((s, r) => s + r.mine.looks, 0), 0)}% of the time, ${f(sum('seenDeaths') / seeds.length / minutes)} explosions/min
  a pilot sees  ${describe(all.map((r) => r.theirs))}; another ship near ${f((100 * sum('company')) / sum('looks'), 0)}%
  a pilot lives ${f(life, 0)} s (${each}), half of them ${f(percentile(lives, 0.5), 0)} s, under 4 s ${f((100 * sum('early')) / lives.length, 0)}%; in motion ${f((100 * sum('moving')) / sum('air'), 0)}%, ${f((60 * sum('shots')) / sum('air'))} shots/min, points/min ${f((60 * sum('points')) / sum('air'), 0)}, with rocks ${f((60 * sum('rockPoints')) / sum('air'), 0)}
  a life ends by a shot ${f((100 * sum('kills')) / lives.length, 0)}%, my shot ${f((100 * sum('killsByMe')) / lives.length, 0)}%, a rock ${f((100 * sum('byRock')) / lives.length, 0)}%, another ship ${f((100 * sum('byShip')) / lives.length, 0)}%; deaths/min in the world ${f(lives.length / seeds.length / minutes)}
  rocks (large medium small) six times in the game: ${all.map((r) => r.bySize.map((s) => s.join(' ')).join(', ')).join(' | ')}; most bullets ${Math.max(...all.map((r) => r.bullets))}, most rocks ${Math.max(...all.map((r) => r.mostRocks))}`
    )
    // The player has four ships.
    if (mortal) {
      const own = all.map((r) => (4 * r.myAir) / r.myDeaths)
      const lost = sum('myDeaths')
      console.log(
        `  my four ships last ${f((4 * sum('myAir')) / lost, 0)} s (${own.map((s) => f(s, 0)).join('/')}), ${lost} lost`
      )
    }
  }
}
