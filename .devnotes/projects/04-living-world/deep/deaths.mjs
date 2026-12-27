// node deaths.mjs [--minutes 20] [--build points] [--pilots 9] <run>@<generation> ... | rule
// Why do rocks kill these pilots? They fly in the arena, with a rule-based pilot in the place of the person. Of each death by a rock this says
// what the pilot saw and did in the last two seconds, and whether another pilot would have got away from there.
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { championsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const minutes = Number(option('minutes', 20))
const seats = Number(option('pilots', 9))
useBuild(option('build', 'points'))
const { engine, env, mean, rule } =
  await import('../../03-hexagonoids-training/pilots.mjs')

const STEP = 33
/** Copies of the game are this many steps apart, and the oldest one is two seconds old. */
const COPY_EVERY = 5
const COPIES = 13
const PERSON = 'player-1'
const { INPUTS } = env

const pilots = words.map((word) => {
  if (word === 'rule') return { name: 'rule', create: rule }
  const [run, generation] = word.split('@')
  const { champion } = championsOf(run)
    .filter((x) => x.champion.generation <= Number(generation))
    .at(-1)
  const executor = championExecutor(algorithms.NEAT, champion)
  return {
    name: run,
    executor,
    create: (game) => env.createNetworkPilot(executor, game),
  }
})
const pilotOf = (id) => pilots[(Number(id.split('-')[1]) - 1) % pilots.length]

const shipOf = (state, id) => state.ships.get(state.players.get(id)?.shipId)
/** What this rock alone looks like to the pilot. */
const lookAtRock = (state, id, rock) => {
  const inputs = env.encodeGameState(
    {
      ...state,
      rocks: new Map([[rock.id, rock]]),
      ships: new Map([[state.players.get(id).shipId, shipOf(state, id)]]),
    },
    id
  )
  const eight = (start) => inputs.slice(start, start + 8)
  const closeness = Math.max(...eight(INPUTS.rocks))
  const danger = Math.max(...eight(INPUTS.danger))
  return {
    closeness,
    danger,
    direction: eight(INPUTS.rocks).indexOf(closeness),
  }
}
const nothing = { left: false, right: false, thrust: false, fire: false }
const HOLD = {
  coast: {},
  thrust: { thrust: true },
  left: { left: true, thrust: true },
  right: { right: true, thrust: true },
}
/**
 * Does the ship crash into a rock within `seconds`, when somebody else flies it from this copy on? The others let go of their
 * keys.
 */
const crashes = (copy, id, create, seconds) => {
  const game = engine.createGame({ seed: `again-${id}-${copy.state.now}` })
  engine.startFromCopy(game.state, copy)
  const pilot = create(game)
  let crashed = false
  const hooks = {
    onCollision: (a, b, type) => {
      if (type !== 'ship-rock') return
      const ship = a.type === 'ship' ? a : b
      if (ship.id === copy.state.players.get(id).shipId) crashed = true
    },
  }
  for (let t = 0; t < (1000 * seconds) / STEP && !crashed; t++) {
    if (shipOf(game.state, id) === undefined) break
    game.tick({ [id]: pilot.fly(game.state, id) }, STEP, hooks)
  }
  return crashed
}

const game = engine.createGame({ seed: 'deaths', useFastThrust: true })
const { state, rng } = game
engine.startArena(state, PERSON, seats, rng)
state.players.get(PERSON).lives = Number.MAX_SAFE_INTEGER
const ids = [...state.players.keys()]
const flies = new Map(
  ids.map((id) => [id, id === PERSON ? rule(game) : pilotOf(id).create(game)])
)
const copies = []
const born = new Map()
const bornAt = new Map()
let hitNow = []
let ended = []
const all = { air: 0, crash: 0, bullet: 0, rock: 0 }
const deaths = []
/** Inputs of ordinary moments, to see what the pilots do when there is no danger. */
const calm = []

const hooks = {
  onCollision: (a, b, type) => {
    const of = (kind) => (a.type === kind ? a : b)
    if (type === 'bullet-rock') {
      const rock = state.rocks.get(of('rock').id)
      const by = state.bullets.get(of('bullet').id)?.playerId
      if (rock) hitNow.push({ x: rock.x, y: rock.y, z: rock.z, by })
    }
    if (!type.includes('ship')) return
    for (const { type: kind, id } of [a, b]) {
      const ship = kind === 'ship' && state.ships.get(id)
      if (!ship || ship.playerId === PERSON) continue
      if (type === 'ship-ship') all.crash++
      else if (type === 'bullet-ship') all.bullet++
      else {
        all.rock++
        const rock = state.rocks.get(of('rock').id)
        ended.push({ id: ship.playerId, rock: { ...rock }, ship })
      }
    }
  },
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const study = ({ id, rock, ship }) => {
  const speed = ship.angularVelocity.length() / engine.MAX_SPEED
  const { executor, name, create } = pilotOf(id)
  const alive = copies.filter(
    ({ copy }) =>
      copy.state.players.get(id).shipId === ship.id &&
      engine.canBeHit(copy.state, copy.state.ships.get(ship.id))
  )
  const seen = alive.map(({ copy, pressed }) => {
    const there = copy.state.rocks.get(rock.id)
    const before = (state.now - copy.state.now) / 1000
    if (there === undefined) return { before, pressed: pressed.get(id) }
    return {
      before,
      pressed: pressed.get(id),
      ...lookAtRock(copy.state, id, there),
    }
  })
  // What the network would do without the eight numbers for danger, in the same moments.
  let changed = 0
  let asked = 0
  if (executor)
    for (const { copy } of alive) {
      const there = copy.state.rocks.get(rock.id)
      if (there === undefined || lookAtRock(copy.state, id, there).danger < 0.2)
        continue
      const inputs = env.encodeGameState(copy.state, id)
      const without = inputs.map((x, i) =>
        i >= INPUTS.danger && i < INPUTS.danger + 8 ? 0 : x
      )
      const keys = (x) => {
        const { left, right, thrust } = env.decodeOutputs(executor.forward(x))
        return `${left}${right}${thrust}`
      }
      asked++
      if (keys(inputs) !== keys(without)) changed++
    }
  const from = (seconds) =>
    alive.findLast(({ copy }) => state.now - copy.state.now >= 1000 * seconds)
      ?.copy
  const fates = {}
  for (const seconds of [0.5, 1, 1.5, 1.9]) {
    const copy = from(seconds)
    if (copy === undefined) continue
    const held = Object.values(HOLD).map((keys) =>
      crashes(copy, id, () => ({ fly: () => ({ ...nothing, ...keys }) }), 2.5)
    )
    fates[seconds] = {
      same: crashes(copy, id, create, 2.5),
      rule: mean([1, 2, 3].map(() => +crashes(copy, id, rule, 2.5))),
      coast: held[0],
      lost: held.every(Boolean),
    }
  }
  const origin = born.get(rock.id)
  deaths.push({
    name,
    size: rock.size,
    speed,
    seen,
    changed,
    asked,
    fates,
    age: (state.now - (bornAt.get(rock.id) ?? 0)) / 1000,
    piece: origin === undefined ? 'whole' : origin === id ? 'own' : 'other',
    young: alive.length < COPIES,
  })
}

const steps = (minutes * 60_000) / STEP
const inputs = {}
for (let t = 0; t < steps; t++) {
  for (const id of ids) inputs[id] = flies.get(id).fly(state, id)
  if (t % COPY_EVERY === 0) {
    copies.push({
      copy: engine.copyGame(state),
      pressed: new Map(ids.map((id) => [id, { ...inputs[id] }])),
    })
    if (copies.length > COPIES) copies.shift()
  }
  if (t % 97 === 0)
    for (const id of ids.slice(1)) {
      const ship = shipOf(state, id)
      if (ship)
        calm.push({
          thrust: inputs[id].thrust,
          turn: inputs[id].left || inputs[id].right,
          speed: ship.angularVelocity.length() / engine.MAX_SPEED,
        })
    }
  const before = new Set(state.rocks.keys())
  for (const id of ids.slice(1)) if (shipOf(state, id)) all.air += STEP / 60_000
  game.tick(inputs, STEP, hooks)
  for (const [id, rock] of state.rocks) {
    if (before.has(id)) continue
    bornAt.set(id, state.now)
    const from = hitNow.toSorted((a, b) => dot(b, rock) - dot(a, rock))[0]
    if (from && dot(from, rock) > 0.98) born.set(id, from.by)
  }
  hitNow = []
  for (const end of ended) study(end)
  ended = []
}

const p = (x) => `${(100 * x).toFixed(0)}%`
const share = (list, test) =>
  p(list.filter(test).length / Math.max(1, list.length))
const report = (name, list) => {
  const last = (seconds) => (d) =>
    d.seen.findLast((s) => s.before >= seconds) ?? {}
  console.log(`\n${name}: ${list.length} deaths by a rock`)
  console.log(
    'size small/medium/large',
    [0, 1, 2].map((size) => share(list, (d) => d.size === size)).join(' ')
  )
  console.log(
    'the rock was whole / a piece of its own shot / of another one',
    ['whole', 'own', 'other']
      .map((x) => share(list, (d) => d.piece === x))
      .join(' ')
  )
  const pieces = list.filter((d) => d.piece !== 'whole')
  console.log(
    'age of these pieces under 0.5, 1, 2, 4 s',
    [0.5, 1, 2, 4].map((s) => share(pieces, (d) => d.age < s)).join(' ')
  )
  console.log(
    'speed at the crash',
    p(mean(list.map((d) => d.speed))),
    'of the top speed; at any time',
    p(mean(calm.map((x) => x.speed)))
  )
  for (const seconds of [0.3, 1, 1.6]) {
    const looks = list.map(last(seconds))
    const there = looks.filter((l) => l.closeness !== undefined)
    console.log(
      `${seconds} s before: rock there ${p(there.length / looks.length)}, close ${mean(there.map((l) => l.closeness)).toFixed(2)}, danger ${mean(there.map((l) => l.danger)).toFixed(2)}, danger over 0.1 ${share(there, (l) => l.danger > 0.1)}, thrust ${share(looks, (l) => l.pressed?.thrust)}, turning ${share(looks, (l) => l.pressed?.left || l.pressed?.right)}, from ahead/side/behind ${[
        [3, 4],
        [1, 2, 5, 6],
        [0, 7],
      ]
        .map((d) => share(there, (l) => d.includes(l.direction)))
        .join(' ')}`
    )
  }
  console.log(
    'at any time: thrust',
    share(calm, (x) => x.thrust),
    'turning',
    share(calm, (x) => x.turn)
  )
  const asked = list.reduce((sum, d) => sum + d.asked, 0)
  console.log(
    'other keys without the danger numbers, in the moments with danger:',
    p(list.reduce((sum, d) => sum + d.changed, 0) / Math.max(1, asked)),
    `of ${asked}`
  )
  for (const seconds of [1.9, 1.5, 1, 0.5]) {
    const fates = list.flatMap((d) => d.fates[seconds] ?? [])
    console.log(
      `from ${seconds} s before (${fates.length}): crashes again ${share(fates, (f) => f.same)}, the rule-based pilot ${p(mean(fates.map((f) => f.rule)))}, without a key ${share(fates, (f) => f.coast)}, whatever key is held ${share(fates, (f) => f.lost)}`
    )
  }
}
console.log(
  `${all.air.toFixed(0)} minutes in the air. Deaths a minute: rocks ${(all.rock / all.air).toFixed(2)}, bullets ${(all.bullet / all.air).toFixed(2)}, crashes ${(all.crash / all.air).toFixed(2)}`
)
report('all', deaths)
if (pilots.length > 1)
  for (const { name } of pilots)
    report(
      name,
      deaths.filter((d) => d.name === name)
    )
