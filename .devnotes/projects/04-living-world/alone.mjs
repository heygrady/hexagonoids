// node alone.mjs [--games 200] [--rocks 20,32,80,128] [--grow 0,1,2] [--most 160] [--world moon]
// How long a round is for a person who is alone on the globe, and how many points it makes. The rule-based pilot flies four
// ships. `--grow` is how many times the rock of the start comes on top in a minute, up to `--most`. Without them it is as in the
// game.
import { engine, rule } from '../03-hexagonoids-training/pilots.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const list = (text) => text.split(',').map(Number)
const games = Number(option('games', 200))
const amounts = list(option('rocks', '20,32,80,128'))
const growths = list(option('grow', String(engine.ALONE_ROCK_GROWTH)))
const most = Number(option('most', engine.ALONE_MOST_ROCKS))

const world = engine.worldOf(option('world', 'earth'))

const ME = 'player-1'
const STEP = 1000 / 60
/** What is within 16 degrees of a ship is on its screen. */
const SCREEN = engine.closenessOn(world, (16 * Math.PI) / 180)
const LOOK = 30
const LONGEST = 20 * 60_000

const fly = (seed, rocks, grow) => {
  const game = engine.createGame({ seed: `alone-${seed}`, world })
  const { state, rng } = game
  engine.startArena(state, ME, 0, rng, rocks)
  // The script does it itself, to try other limits.
  state.rockGrowth = 0
  const pilot = rule(game)
  const deaths = []
  let born = 0
  let quick = 0
  let seen = 0
  let looks = 0
  const first = { seen: 0, looks: 0 }
  const inputs = {}
  for (let i = 0; state.endedAt === null && state.now < LONGEST; i++) {
    state.globeRocks = Math.min(most, rocks * (1 + (grow * state.now) / 60_000))
    inputs[ME] = pilot.fly(state, ME)
    game.tick(inputs, STEP, {
      onPlayerDied: () => {
        deaths.push(state.now)
        if (state.now - born < 3000) quick++
      },
      onPlayerRegenerated: () => {
        born = state.now
      },
    })
    const ship = state.ships.get(state.players.get(ME).shipId)
    if (i % LOOK !== 0 || ship === undefined) continue
    looks++
    for (const rock of state.rocks.values()) {
      if (rock.x * ship.x + rock.y * ship.y + rock.z * ship.z > SCREEN) seen++
    }
    if (state.now < 30_000) Object.assign(first, { seen, looks })
  }
  const { score } = state.players.get(ME)
  return {
    seconds: state.now / 1000,
    score,
    quick,
    deaths,
    seen: seen / looks,
    first: first.seen / first.looks,
    atEnd: state.globeRocks,
  }
}

const at = (values, share) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length * share)]
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length
const report = (rocks, grow) => {
  const all = Array.from({ length: games }, (_, i) => fly(i, rocks, grow))
  const of = (key) => all.map((one) => one[key])
  const lengths = of('seconds')
  const scores = of('score')
  console.log(
    `${rocks} + ${rocks * grow} a minute: a round of ${mean(lengths).toFixed(0)} s (a tenth ${at(lengths, 0.1).toFixed(0)}, half ${at(lengths, 0.5).toFixed(0)}, three quarters ${at(lengths, 0.75).toFixed(0)}, nine tenths ${at(lengths, 0.9).toFixed(0)}), points ${mean(scores).toFixed(0)} (half ${at(scores, 0.5)}, nine tenths ${at(scores, 0.9)}), on screen ${mean(of('first')).toFixed(1)} in the first 30 s, ${mean(of('seen')).toFixed(1)} in all, rock at the end ${mean(of('atEnd')).toFixed(0)}, lost at once ${((100 * mean(of('quick'))) / 4).toFixed(0)}%`
  )
}

for (const rocks of amounts) {
  for (const grow of growths) report(rocks, grow)
}
