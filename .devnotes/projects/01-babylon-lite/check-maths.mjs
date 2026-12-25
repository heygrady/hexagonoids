// Plays whole games with Babylon's vectors and with the experiment's own, and compares every number
// in the state to the last bit. Then it times a step with each. Build the packages first.
//
//   node .devnotes/projects/01-babylon-lite/check-maths.mjs [games]      compare and time
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'

const root = new URL('../../../', import.meta.url)
const ownMaths = new URL(
  'apps/hexagonoids/src/experiments/babylon-lite/maths.ts',
  root
).href

if (process.argv[2] === 'play') {
  const [, , , which, games, timed] = process.argv
  if (which === 'own') {
    registerHooks({
      resolve: (specifier, context, next) =>
        specifier === '@babylonjs/core/Maths/math.vector.js'
          ? { url: ownMaths, shortCircuit: true, format: 'module-typescript' }
          : next(specifier, context),
    })
  }
  const engine = await import(
    new URL('packages/hexagonoids-engine/dist/esm/index.js', root).href
  )
  const result = play(engine, Number(games), timed === 'timed')
  console.log(JSON.stringify(result))
} else {
  const games = process.argv[2] ?? '40'
  const run = (which, count, timed) => {
    const child = spawnSync(
      process.execPath,
      [import.meta.filename, 'play', which, count, timed ? 'timed' : ''],
      { encoding: 'utf8', timeout: 600_000 }
    )
    if (child.status !== 0) throw new Error(child.stderr)
    return JSON.parse(child.stdout)
  }
  const babylon = run('babylon', games, false)
  const own = run('own', games, false)
  console.log(
    `${games} games, ${own.steps} steps, ${own.numbers} numbers compared:`,
    own.hash === babylon.hash ? 'identical to the last bit' : 'DIFFERENT'
  )
  if (own.hash !== babylon.hash) process.exitCode = 1

  const times = { babylon: [], own: [] }
  for (let i = 0; i < 7; i++) {
    for (const which of ['babylon', 'own']) {
      times[which].push(run(which, '30', true).microsecondsPerStep)
    }
  }
  for (const [which, list] of Object.entries(times)) {
    list.sort((a, b) => a - b)
    console.log(
      `${which}: ${list[3].toFixed(2)} us a step (7 runs, ${list[0].toFixed(2)} to ${list[6].toFixed(2)})`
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

function play(engine, games, timed) {
  const hash = createHash('sha256')
  const numbers = new Float64Array(16)
  const bytes = new Uint8Array(numbers.buffer)
  let count = 0
  let steps = 0
  const add = (...values) => {
    numbers.set(values)
    hash.update(bytes.subarray(0, values.length * 8))
    count += values.length
  }
  const started = process.cpuUsage()
  for (let seed = 0; seed < games; seed++) {
    engine.resetIdCounter()
    // Half the games use the plain thrust and movement functions, which call more of the maths.
    const game = engine.createGame({
      seed: `game-${seed}`,
      useFastThrust: timed || seed % 2 === 0,
    })
    engine.startPlayer(game.state, 'p', game.rng)
    const random = seeded(seed)
    // Several frame times: the usual screens, and the step that training uses.
    const step = [1000 / 60, 33, 1000 / 144, 1000 / 30][seed % 4]
    let input
    for (let i = 0; i < 9000; i++, steps++) {
      if (i % 12 === 0) {
        input = {
          left: random() < 0.3,
          right: random() < 0.3,
          thrust: random() < 0.5,
          fire: random() < 0.7,
        }
      }
      game.tick({ p: input }, step)
      if (game.state.endedAt != null) {
        engine.restartGame(game.state, 'p', game.rng)
      }
      if (timed) continue
      for (const kind of ['ships', 'rocks', 'bullets']) {
        for (const thing of game.state[kind].values()) {
          const { orientation: o, angularVelocity: v } = thing
          add(thing.x, thing.y, thing.z, o.x, o.y, o.z, o.w, v.x, v.y, v.z)
          add(thing.yaw ?? 0, thing.size ?? 0)
        }
      }
      const player = game.state.players.get('p')
      add(player.score, player.lives, game.state.now)
    }
  }
  // Processor time, not time on the clock: other work on the machine counts for less.
  const used = process.cpuUsage(started)
  const microseconds = used.user + used.system
  return {
    hash: hash.digest('hex'),
    numbers: count,
    steps,
    microsecondsPerStep: microseconds / steps,
  }
}
