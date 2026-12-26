// node same.mjs [games]
// Plays games of every kind and prints one fingerprint of all numbers in them, to the last bit. Run it before and after
// a change that should only make the engine faster. The same fingerprints mean the same games.
import { createHash } from 'node:crypto'

import { engine, env } from './pilots.mjs'

const games = Number(process.argv[2] ?? 12)
const PERSON = 'player-1'

/** Adds every place, speed, score and clock of a moment. */
function note(hash, state) {
  const numbers = [state.now]
  for (const { score, lives, wave, alive } of state.players.values()) {
    numbers.push(score, lives, wave, Number(alive))
  }
  for (const list of [state.ships, state.rocks, state.bullets]) {
    for (const thing of list.values()) {
      const { x, y, z, orientation: q, angularVelocity: v } = thing
      numbers.push(x, y, z, q.x, q.y, q.z, q.w, v.x, v.y, v.z)
      numbers.push(thing.yaw ?? 0, thing.size ?? 0)
    }
  }
  hash.update(new Uint8Array(new Float64Array(numbers).buffer))
}

/** Numbers between 0 and 1, the same for the same seed. */
function randoms(seed) {
  let last = seed * 7919 + 1
  return () => {
    last = (last * 48271) % 2147483647
    return last / 2147483647
  }
}

/** A game that rule-based pilots fly. With `keys`, somebody hits random keys in the person's place. */
function play(
  seed,
  { others = 0, start, step = () => 33, ticks = 4000, keys, fast, eyes }
) {
  const game = engine.createGame({
    seed: `same-${seed}`,
    useFastThrust: fast ?? true,
  })
  const { state, rng } = game
  const random = randoms(seed)
  const hash = createHash('md5')
  if (start) start(state, PERSON, others, rng)
  else engine.startPlayer(state, PERSON, rng)
  state.players.get(PERSON).lives = 1e9
  const pilots = [...state.players.keys()].map((id) => [
    id,
    engine.createRulePilot(rng),
  ])
  let held = {}
  for (let i = 0; i < ticks; i++) {
    const inputs = {}
    for (const [id, pilot] of pilots) inputs[id] = pilot.fly(state, id)
    if (keys && i % 6 === 0) {
      const turn = random()
      held = {
        left: turn < 0.3,
        right: turn > 0.7,
        thrust: random() < 0.5,
        fire: random() < 0.6,
      }
    }
    if (keys) inputs[PERSON] = held
    game.tick(inputs, step(random))
    note(hash, state)
    if (!eyes) continue
    for (const id of state.players.keys()) {
      hash.update(new Float64Array(env.encodeGameState(state, id)))
    }
  }
  return hash.digest('hex')
}

/** A flight of a network with random weights, as in training. */
function fly(seed) {
  const random = randoms(seed)
  const weights = Array.from({ length: 4 }, () =>
    Array.from({ length: env.INPUT_COUNT + 1 }, () => random() * 4 - 2)
  )
  const forward = (inputs) =>
    weights.map((row) => {
      const total = inputs.reduce((s, x, i) => s + x * row[i], row.at(-1))
      return 1 / (1 + Math.exp(-total))
    })
  return JSON.stringify(
    env.simulateGame(
      env.createNeatAgent(),
      { others: seed % 3, spareShips: 1, maxTicks: 6000 },
      `same-${seed}`,
      { forward }
    )
  )
}

const kinds = {
  play: (i) => play(i, {}),
  'random keys': (i) => play(i, { keys: true }),
  'uneven steps': (i) => play(i, { step: (random) => 4 + random() * 29 }),
  'plain thrust': (i) => play(i, { fast: false }),
  arena: (i) =>
    play(i, { start: engine.startArena, others: 2 + (i % 9), ticks: 2000 }),
  overseer: (i) =>
    play(i, { start: engine.startOverseer, others: 20 + i, ticks: 1000 }),
  'what they see': (i) =>
    play(i, { start: engine.startArena, others: 8, ticks: 2000, eyes: true }),
  training: fly,
}
for (const [name, run] of Object.entries(kinds)) {
  const all = createHash('md5')
  for (let i = 0; i < games; i++) all.update(run(i))
  console.log(name.padEnd(14), all.digest('hex').slice(0, 12))
}
