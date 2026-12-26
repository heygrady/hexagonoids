// Plays the same games with two builds of the packages, and compares every number to the last bit. Then it
// times a step with each. For a change that must not change the game, such as new maths.
//
//   node .devnotes/projects/01-babylon-lite/check-maths.mjs <old> [games]
//
// <old> is a folder with the old packages, `hexagonoids-engine` and `hexagonoids-environment`, each with its
// `dist` and `package.json`. To make one from the old code, build it with `yarn build:packages` and copy the
// two packages to `node_modules/.old/node_modules/@heygrady/`. There they find what they import.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [, , ...words] = process.argv
if (words[0] === 'play') {
  const [, folder, kind, seed, timed] = words
  console.log(
    JSON.stringify(await play(folder, kind, Number(seed), timed === 'timed'))
  )
} else {
  await compare(resolve(words[0]), Number(words[1] ?? 40))
}

async function compare(old, games) {
  const now = fileURLToPath(new URL('../../../packages', import.meta.url))
  const run = (folder, kind, seed, timed = '') => {
    const child = spawnSync(
      process.execPath,
      [import.meta.filename, 'play', folder, kind, String(seed), timed],
      { encoding: 'utf8', timeout: 600_000 }
    )
    if (child.status !== 0) throw new Error(child.stderr)
    return JSON.parse(child.stdout)
  }

  for (const kind of ['play', 'arena', 'training']) {
    let same = 0
    const total = { steps: 0, numbers: 0, ended: 0 }
    for (let seed = 0; seed < games; seed++) {
      const a = run(old, kind, seed)
      const b = run(now, kind, seed)
      if (a.hash === b.hash) same++
      else {
        const step = a.marks.findIndex((mark, i) => mark !== b.marks[i])
        console.log(`${kind} ${seed}: DIFFERENT, first after step ${step}`)
        process.exitCode = 1
      }
      for (const key of Object.keys(total)) total[key] += b[key]
    }
    console.log(
      `${kind}: ${same} of ${games} runs identical to the last bit`,
      `(${total.steps} steps, ${total.numbers} numbers, ${total.ended} games played to the end)`
    )
  }

  // Each pair plays the same game, one straight after the other, so that a busy machine slows both.
  const PAIRS = 15
  const middle = (list) => list.toSorted((a, b) => a - b)[(PAIRS - 1) / 2]
  for (const kind of ['play', 'arena']) {
    const pairs = Array.from({ length: PAIRS }, (_, seed) => {
      const order = seed % 2 === 0 ? [old, now] : [now, old]
      const [a, b] = order.map((f) => run(f, kind, seed, 'timed').microseconds)
      return seed % 2 === 0 ? { before: a, after: b } : { before: b, after: a }
    })
    const before = middle(pairs.map((pair) => pair.before))
    const after = middle(pairs.map((pair) => pair.after))
    const change = middle(pairs.map((pair) => pair.after / pair.before - 1))
    console.log(
      `${kind}: a step takes ${after.toFixed(1)} us, it was ${before.toFixed(1)} us.`,
      `The middle change of ${PAIRS} pairs is ${(change * 100).toFixed(1)}%.`
    )
  }
}

/** Seeded random numbers, so both runs press the same keys. */
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Takes in numbers, and notes what it has at every step, to find the first step that differs. */
function createRecord() {
  const hash = createHash('sha256')
  const marks = []
  const record = {
    numbers: 0,
    add(...values) {
      hash.update(new Uint8Array(Float64Array.from(values).buffer))
      record.numbers += values.length
    },
    mark: () => marks.push(hash.copy().digest('hex').slice(0, 8)),
    end: () => ({ hash: hash.digest('hex'), marks, numbers: record.numbers }),
  }
  return record
}

async function play(folder, kind, seed, timed) {
  const load = (name) =>
    import(pathToFileURL(join(folder, name, 'dist/esm/index.js')).href)
  const engine = await load('hexagonoids-engine')
  if (kind === 'training') {
    return train(engine, await load('hexagonoids-environment'), seed)
  }
  return fly(engine, kind, seed, timed)
}

/** Whole games: 9,000 steps, and from there to the end of the game that is on. */
function fly(engine, kind, seed, timed) {
  const record = createRecord()
  const random = seeded(seed)
  engine.resetIdCounter()
  // Half the games use the plain thrust, which calls more of the maths. The app uses the fast one.
  const useFastThrust = timed || seed % 2 === 0
  const game = engine.createGame({ seed: `game-${seed}`, useFastThrust })
  const { state, rng } = game
  const flyOpponents = engine.createOpponentPilots(() =>
    engine.createRulePilot(rng)
  )
  const start = () =>
    kind === 'arena'
      ? engine.startArena(state, 'p', 10, rng)
      : state.players.size === 0
        ? engine.startPlayer(state, 'p', rng)
        : engine.restartGame(state, 'p', rng)
  start()

  // The usual screens, and the step that training uses.
  const step = [1000 / 60, 33, 1000 / 144, 1000 / 30][seed % 4]
  // The app's hooks as plain sums: what the camera sees, and the closer look at a hit.
  const hooks = {
    isRockOnScreen: (point) => {
      const { shipId } = state.players.get('p') ?? {}
      const ship = state.ships.get(shipId)
      if (ship === undefined) return false
      return point.x * ship.x + point.y * ship.y + point.z * ship.z > 0.95
    },
    verifyCollision: () => random() < 0.5,
  }
  let input = {}
  let steps = 0
  let ended = 0
  const started = process.cpuUsage()
  for (; steps < 9000 || (state.endedAt == null && steps < 90_000); steps++) {
    if (steps % 12 === 0) {
      input = {
        left: random() < 0.3,
        right: random() < 0.3,
        thrust: random() < 0.5,
        fire: random() < 0.7,
      }
    }
    game.tick(
      { ...flyOpponents(state), p: input },
      step,
      seed % 3 === 0 ? undefined : hooks
    )
    if (!timed) {
      addState(record, state)
      record.mark()
    }
    if (state.endedAt != null) {
      ended++
      if (steps < 8999) start()
    }
  }
  // Processor time, not time on the clock: other work on the machine counts for less.
  const { user, system } = process.cpuUsage(started)
  return {
    ...record.end(),
    steps,
    ended,
    microseconds: (user + system) / steps,
  }
}

function addState(record, state) {
  for (const things of [state.ships, state.rocks, state.bullets]) {
    record.add(things.size)
    for (const thing of things.values()) {
      const { orientation: o, angularVelocity: v } = thing
      record.add(thing.x, thing.y, thing.z, o.x, o.y, o.z, o.w, v.x, v.y, v.z)
      record.add(thing.yaw ?? 0, thing.size ?? 0, thing.firedAt ?? 0)
    }
  }
  for (const { score, lives, wave } of state.players.values()) {
    record.add(score, lives, wave)
  }
  record.add(state.now)
}

/** What training does: score a network on exercises, on saved scenes and on a whole game. */
function train(engine, environment, seed) {
  const record = createRecord()
  const random = seeded(seed)
  engine.resetIdCounter()

  const bank = []
  const game = engine.createGame({ seed: `bank-${seed}` })
  engine.startPlayer(game.state, 'p', game.rng)
  for (let i = 0; bank.length < 12 && i < 5000; i++) {
    game.tick({ p: { thrust: i % 40 < 20, fire: true, left: i % 9 < 2 } }, 33)
    if (game.state.endedAt != null) {
      engine.restartGame(game.state, 'p', game.rng)
    }
    const { shipId } = game.state.players.get('p')
    if (i % 60 === 59 && game.state.ships.has(shipId)) {
      const id = `scene-${i}`
      bank.push(environment.captureSnapshot(game.state, 'p', { id }))
    }
  }

  // A random network. It also takes in every number that the agent sees.
  let steps = 0
  const weights = []
  const forward = (inputs) => {
    steps++
    record.add(...inputs)
    record.mark()
    return [0, 1, 2, 3].map((output) => {
      let sum = 0
      for (let i = 0; i < inputs.length; i++) {
        weights[output * 1000 + i] ??= random() * 4 - 2
        sum += inputs[i] * weights[output * 1000 + i]
      }
      return 1 / (1 + Math.exp(-sum))
    })
  }
  const { simulation } = environment.DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG
  const world = environment.createEnvironment({
    simulation: {
      ...simulation,
      curriculumEnabled: true,
      scenarioJitterSpeed: 0.2,
    },
    scenarioBank: bank,
    scenarioWeight: 1,
    fullGameWeight: 1,
    curriculumWeight: 1,
  })
  const rng = { gen: () => seed + 0.5 }
  const fitness = world.evaluate({ forward, isAsync: false }, { rng })
  record.add(fitness)
  record.mark()
  return { ...record.end(), steps, ended: 1, fitness }
}
