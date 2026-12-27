// node zoom.mjs [--seeds 1,2] [--at g20] [--ships 30] [--mode overseer] [--minutes 10] [--me still] [--from 0] [--games 2] [--rule 0]
// How many ships and rocks one sees from each distance of the view key, against the share of the globe that one sees. It goes by
// the game's own camera and its own rules for "on the screen". The heroes come from `learn.mjs` in project 03, as in `world.mjs`.
import { rolldown } from 'rolldown'

import { fleetAt } from '../03-hexagonoids-training/fleet.mjs'
import { engine, env, rule } from '../03-hexagonoids-training/pilots.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words[i + 1]
}
const seeds = option('seeds', '1,2').split(',')
/** Games to play. Each takes the next of the seeds for its pilots. */
const games = Number(option('games', seeds.length))
const at = option('at', 'g20')
const ships = Number(option('ships', 30))
const minutes = Number(option('minutes', 10))
const mode = option('mode', 'overseer')
const flown = option('me', 'still')
/** Seconds of the world before the first look. */
const from = Number(option('from', 0))
/**
 * What "on the screen" means for things that come in. The game goes by the near view, 0. To compare: 1 and 2 go by what the
 * view key shows after one and two presses, and -1 lets them come in anywhere.
 */
const ruled = Number(option('rule', 0))
const goals = option('goals', 'miner,hunter,generalist').split(',')

const app = new URL('../../../apps/hexagonoids/', import.meta.url).pathname
const own = `${app}src/components/hexagonoids/`
const bundle = await rolldown({
  input: {
    frame: `${own}frame/frame.ts`,
    zoom: `${own}frame/zoom.ts`,
    instances: `${own}render/instances.ts`,
    onScreen: `${app}test/helpers/onScreen.ts`,
  },
  logLevel: 'silent',
  platform: 'node',
})
const folder = new URL('out/zoom/', import.meta.url).pathname
await bundle.write({ dir: folder, format: 'esm', entryFileNames: '[name].mjs' })
const { createFrame } = await import(`${folder}frame.mjs`)
const { nextZoom, easeZoom } = await import(`${folder}zoom.mjs`)
const { createLists } = await import(`${folder}instances.mjs`)
const { isInPicture } = await import(`${folder}onScreen.mjs`)

const ME = 'player-1'
const STEP = 1000 / 30
/** Steps between two looks: half a second. */
const LOOK = 15
const LEVELS = ['near', 'V', 'V V']
const f = (x, digits = 1) => x.toFixed(digits)
const NO_KEYS = { left: false, right: false, thrust: false, fire: false }

const play = (number) => {
  const seed = seeds[number % seeds.length]
  const game = engine.createGame({ seed: `zoom-${number}` })
  const { state, rng } = game
  const begin = mode === 'arena' ? engine.startArena : engine.startOverseer
  begin(state, ME, ships, rng)
  state.players.get(ME).lives = 1e9
  const { heroes } = at === 'rule' ? { heroes: [] } : fleetAt(seed, at, goals)
  let turn = 0
  const pilots = engine.createOpponentPilots(() =>
    env.createHeroPilot(() => heroes[turn++ % heroes.length], rule(game), game)
  )
  const frame = createFrame(game, 1280, 720, () => 0)
  frame.startGame()
  const lists = createLists()
  /** The same camera from each distance. */
  const views = () =>
    LEVELS.map((_, level) => {
      const view = { ...frame.view, zoom: 'normal' }
      for (let i = 0; i < level; i++) nextZoom(view)
      easeZoom(view, 1e6)
      return view
    })
  // Points all over the globe, to know which share of it is in the picture.
  const globe = Array.from({ length: 4000 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 4000
    const angle = i * Math.PI * (3 - Math.sqrt(5))
    const flat = Math.sqrt(1 - y * y)
    return { x: flat * Math.cos(angle), y, z: flat * Math.sin(angle) }
  })
  const r = {
    looks: 0,
    alive: 0,
    rocks: 0,
    levels: LEVELS.map(() => ({ globe: 0, ships: 0, rocks: 0, none: 0 })),
    lives: 0,
    air: 0,
  }
  const hooks = {
    ...frame.hooks,
    isRockOnScreen: (point) => {
      if (ruled === 0) return frame.hooks.isRockOnScreen(point)
      return ruled > 0 && isInPicture(views()[ruled], point)
    },
    verifyCollision: (a, b, type) =>
      state.ships.get(b.id)?.playerId !== ME &&
      state.ships.get(a.id)?.playerId !== ME &&
      frame.hooks.verifyCollision(a, b, type),
    onPlayerDied: (id) => {
      if (id !== ME) r.lives++
    },
  }
  let until = 0
  let left = false
  const cruise = () => {
    if (flown === 'still') return NO_KEYS
    if (state.now >= until) {
      left = !left && rng.gen() < 0.5
      until = state.now + (left ? 200 : 2000)
    }
    const ship = state.ships.get(state.players.get(ME).shipId)
    const slow = ship.angularVelocity.length() < engine.MAX_SPEED / 3
    return { ...NO_KEYS, left, thrust: slow }
  }
  for (let t = 0; t * STEP < minutes * 60000; t++) {
    game.tick({ ...pilots(state), [ME]: cruise() }, STEP, hooks)
    frame.fill(lists)
    r.air += ((state.ships.size - 1) * STEP) / 1000
    if (t % LOOK !== 0 || t * STEP < from * 1000) continue
    const others = [...state.ships.values()].filter((s) => s.playerId !== ME)
    const rocks = [...state.rocks.values()]
    r.looks++
    r.alive += others.length
    r.rocks += rocks.length
    for (const [level, view] of views().entries()) {
      const at = r.levels[level]
      const seen = others.filter((s) => isInPicture(view, s)).length
      at.ships += seen
      at.none += seen === 0
      at.rocks += rocks.filter((s) => isInPicture(view, s)).length
      if (r.looks % 20 === 1) {
        at.globe +=
          (20 * globe.filter((p) => isInPicture(view, p)).length) / globe.length
      }
    }
  }
  return r
}

const all = Array.from({ length: games }, (_, i) => play(i))
const sum = (pick) => all.reduce((s, r) => s + pick(r), 0)
const looks = sum((r) => r.looks)
console.log(
  `${mode} ${at}, ${ships} ships, I fly: ${flown}; alive ${f(sum((r) => r.alive) / looks)}, a ship lives ${f(sum((r) => r.air) / sum((r) => r.lives))} s`
)
for (const [i, name] of LEVELS.entries()) {
  const of = (key) => sum((r) => r.levels[i][key])
  console.log(
    `  ${name.padEnd(5)} globe ${f((100 * of('globe')) / looks)}%  ships ${f((100 * of('ships')) / sum((r) => r.alive))}% = ${f(of('ships') / looks)}, none ${f((100 * of('none')) / looks, 0)}% of the time  rocks ${f((100 * of('rocks')) / sum((r) => r.rocks))}% = ${f(of('rocks') / looks)}`
  )
}
