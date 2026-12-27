// node lives.mjs [--worlds pluto,moon,earth,jupiter] [--ships 8 | 8,26] [--surface] [--rocks 32] [--minutes 20] [--seeds 1,2,3] [champion files ...]
// The arena on each world, without a page: how long lives last, what is on the player's screen, and how long a step takes.
// The files are networks as the telemetry keeps them, and they take turns. Without any, rule-based pilots fly.
// A rule-based pilot sits in the player's seat, in front of the game's own camera, and can crash. `--surface` counts `--ships` on
// Earth, so that a small world gets fewer and a giant more.
import { readFileSync } from 'node:fs'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { engine, env, rule } from '../03-hexagonoids-training/pilots.mjs'
import { createScreen } from '../03-hexagonoids-training/screen.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const goesBySurface = words.includes('--surface')
if (goesBySurface) words.splice(words.indexOf('--surface'), 1)
const worlds = option('worlds', 'pluto,moon,earth,jupiter').split(',')
const counts = option('ships', '8').split(',').map(Number)
const rocks = Number(option('rocks', engine.GLOBE_ROCKS))
const minutes = Number(option('minutes', 20))
const seeds = option('seeds', '1,2,3').split(',')
const heroes = words.map((file) =>
  championExecutor(algorithms.NEAT, JSON.parse(readFileSync(file, 'utf8')))
)

const ME = 'player-1'
const STEP = 1000 / 60
/** Steps between two looks: a quarter of a second. */
const LOOK = 15
/** Two ships are in company when they are nearer than this, in radians of Earth. */
const COMPANY = (14 / 180) * Math.PI
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const now = () => {
  const { user, system } = process.threadCpuUsage()
  return (user + system) / 1000
}

function play(world, seed, ships) {
  const screen = createScreen(world)
  const game = engine.createGame({ seed: `world-${seed}`, world })
  const { state, rng } = game
  engine.startArena(state, ME, ships, rng, rocks)
  state.players.get(ME).lives = 1e9
  let turn = Number(seed)
  const pick = () => heroes[turn++ % heroes.length]
  const pilots = engine.createOpponentPilots(() =>
    heroes.length === 0
      ? rule(game)
      : env.createHeroPilot(pick, rule(game), game)
  )
  const me = rule(game)
  const near = engine.closenessOn(world, COMPANY)

  const r = { looks: 0, rocks: 0, few: 0, most: 0, ships: 0, any: 0 }
  Object.assign(r, { company: 0, others: 0, points: 0, air: 0, all: 0 })
  const lives = { mine: [], theirs: [] }
  const causes = { rock: 0, shot: 0, ship: 0 }
  const steps = []
  const bornAt = new Map()
  const shipOf = (id) => state.ships.get(state.players.get(id).shipId)
  screen.start(shipOf(ME))
  const hooks = {
    ...screen.hooks,
    getRegenerationPosition: (id) =>
      id === ME ? screen.hooks.getRegenerationPosition() : undefined,
    onPlayerRegenerated: (id) => bornAt.set(id, state.now),
    onPlayerDied: (id) => {
      const life = (state.now - (bornAt.get(id) ?? 0)) / 1000
      lives[id === ME ? 'mine' : 'theirs'].push(life)
    },
    onScoreChanged: (id, _score, points) => {
      if (id !== ME) r.points += points
    },
    onCollision: (_a, _b, type) => {
      if (type === 'ship-rock') causes.rock++
      else if (type === 'bullet-ship') causes.shot++
      else if (type === 'ship-ship') causes.ship += 2
    },
  }
  for (let t = 0; t * STEP < minutes * 60_000; t++) {
    const start = now()
    const inputs = pilots(state)
    const own = shipOf(ME)
    if (own !== undefined) inputs[ME] = me.fly(state, ME)
    game.tick(inputs, STEP, hooks)
    steps.push(now() - start)
    const ship = shipOf(ME)
    if (ship !== undefined) screen.move(ship, STEP)
    r.air += ((state.ships.size - (ship === undefined ? 0 : 1)) * STEP) / 1000
    if (t % LOOK !== 0 || ship === undefined) continue
    let seen = 0
    for (const rock of state.rocks.values()) seen += screen.shows(rock)
    r.looks++
    r.all += state.rocks.size
    r.rocks += seen
    r.few += seen <= 1
    r.most = Math.max(r.most, seen)
    let ships = 0
    for (const other of state.ships.values()) {
      if (other === ship) continue
      ships += screen.shows(other)
      r.others++
      for (const third of state.ships.values()) {
        if (third === other || dot(other, third) < near) continue
        r.company++
        break
      }
    }
    r.ships += ships
    r.any += ships > 0
  }
  return { ...r, lives, causes, steps }
}

const f = (x, digits = 1) => x.toFixed(digits)
const middle = (list, share = 0.5) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length * share)] ?? Number.NaN
console.log(
  `${heroes.length || 'no'} networks, rocks ${rocks}, ${seeds.length} x ${minutes} min`
)
for (const id of worlds) {
  const world = engine.worldOf(id)
  for (const count of counts) {
    const ships = goesBySurface
      ? Math.max(1, Math.round(count * world.surface))
      : count
    const all = seeds.map((seed) => play(world, seed, ships))
    const sum = (key) => all.reduce((s, r) => s + r[key], 0)
    const mine = all.flatMap((r) => r.lives.mine)
    const theirs = all.flatMap((r) => r.lives.theirs)
    const cause = (key) => all.reduce((s, r) => s + r.causes[key], 0)
    const deaths = cause('rock') + cause('shot') + cause('ship')
    const steps = all.flatMap((r) => r.steps.slice(600))
    const looks = sum('looks')
    const mean = (list) => list.reduce((s, x) => s + x, 0) / list.length
    console.log(
      `${id.padEnd(8)} ${String(ships).padStart(2)} ships, ${f(sum('all') / looks, 0)} rocks | screen: ${f(sum('rocks') / looks)} rocks, most ${Math.max(...all.map((r) => r.most))}, at most one ${f((100 * sum('few')) / looks, 0)}%, ${f(sum('ships') / looks, 2)} ships, any ${f((100 * sum('any')) / looks, 0)}% | life: mine ${f(mean(mine), 0)} s (half ${f(middle(mine), 0)}), theirs ${f(mean(theirs), 0)} s (half ${f(middle(theirs), 0)}), ${f((60 * sum('points')) / sum('air'), 0)} points/min, company ${f((100 * sum('company')) / sum('others'), 0)}% | by rock ${f((100 * cause('rock')) / deaths, 0)}%, shot ${f((100 * cause('shot')) / deaths, 0)}%, ship ${f((100 * cause('ship')) / deaths, 0)}% | step ${f(middle(steps), 3)} ms, 99% ${f(middle(steps, 0.99), 3)}`
    )
  }
}
