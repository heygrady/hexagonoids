// node living.mjs [workers] [opponents] [minutes] [seeds]
// Plays the arena with pilots that learn only while their ships are away, as the app does it, next to pilots that learn all
// the time. The game and the learning are real, and so is the code of the app that decides who learns. Only the time that a
// generation takes comes from `grow.mjs`, so this runs in a minute, on any computer.
import { registerHooks } from 'node:module'

import { grown } from './grown.mjs'

// The app leaves out the ends of file names, and Node wants them.
registerHooks({
  resolve: (name, context, next) =>
    next(/^\.{1,2}\/[^.]+$/.test(name) ? `${name}.ts` : name, context),
})

const [, , workers = '6', opponents = '8', minutes = '5', seeds = '1,2'] =
  process.argv
const app = new URL(
  '../../../apps/hexagonoids/src/components/hexagonoids/training/',
  import.meta.url
).href
const engine = await import(
  new URL(
    '../../../packages/hexagonoids-engine/dist/esm/index.js',
    import.meta.url
  ).href
)
const env = await import(
  new URL(
    '../../../packages/hexagonoids-environment/dist/esm/index.js',
    import.meta.url
  ).href
)
const { learnOnDeath } = await import(`${app}learnOnDeath.ts`)
const { networkOf } = await import(`${app}heroes.ts`)

const PERSON = 'player-1'
const STEP = 1000 / 60
const goalOf = (id) => env.GOAL_NAMES[(Number(id.split('-')[1]) - 1) % 3]

/** The workers, in the time of the game. Populations that evolve at the same moment share them. */
function pretendWorkers(seed) {
  const done = Object.fromEntries(env.GOAL_NAMES.map((goal) => [goal, 0]))
  const running = new Map()
  let report = () => {}
  const next = (goal) => grown(goal, seed).generations[done[goal]]
  return {
    done,
    running,
    start: (onGeneration) => {
      report = onGeneration
      return {
        evolve: (goal, { secondsLimit = Number.POSITIVE_INFINITY } = {}) =>
          new Promise((resolve) => {
            if (next(goal) === undefined)
              throw new Error(`Grow more generations of the ${goal}`)
            running.set(goal, {
              resolve,
              limit: secondsLimit * 1000,
              elapsed: 0,
              left: next(goal).time(workers),
            })
          }),
        stop: async () => {},
        close: async () => {},
      }
    },
    pass: (milliseconds) => {
      const share = milliseconds / running.size
      for (const [goal, run] of running) {
        run.elapsed += milliseconds
        run.left -= share
        if (run.left > 0) continue
        const { champion } = next(goal)
        done[goal]++
        report(goal, { champion, elapsedMs: run.elapsed })
        if (run.elapsed >= run.limit || next(goal) === undefined) {
          running.delete(goal)
          run.resolve('time')
        } else run.left += next(goal).time(workers)
      }
    },
  }
}

async function play(seed, always) {
  const game = engine.createGame({
    seed: `living-${seed}`,
    useFastThrust: true,
  })
  const { state, rng } = game
  const newest = new Map()
  const pretend = pretendWorkers(seed)
  const learning = learnOnDeath({
    start: pretend.start,
    populationOf: (id) => (id === PERSON ? undefined : goalOf(id)),
    onChampion: (goal, champion) => newest.set(goal, networkOf(champion)),
  })
  if (always) {
    const { evolve } = pretend.start((goal, { champion }) =>
      newest.set(goal, networkOf(champion))
    )
    for (const goal of env.GOAL_NAMES) void evolve(goal)
  }
  engine.startArena(state, PERSON, Number(opponents), rng)
  state.players.get(PERSON).lives = 1e9
  const person = engine.createRulePilot(rng)
  const fly = engine.createOpponentPilots((id) =>
    env.createHeroPilot(
      () => newest.get(goalOf(id)),
      engine.createRulePilot(rng),
      game
    )
  )
  const seen = { deaths: 0, away: 0, busy: 0, late: 0, marks: [] }
  const hooks = { onPlayerDied: (id) => (seen.deaths += id === PERSON ? 0 : 1) }
  const steps = (Number(minutes) * 60_000) / STEP
  for (let t = 1; t <= steps; t++) {
    game.tick(
      { ...fly(state), [PERSON]: person.fly(state, PERSON) },
      STEP,
      hooks
    )
    if (!always) learning.look(state)
    const isAway = [...state.players.values()].some(
      ({ id, alive }) => id !== PERSON && !alive
    )
    seen.away += isAway / steps
    seen.busy += (pretend.running.size > 0) / steps
    seen.late += (pretend.running.size > 0 && !isAway) / steps
    pretend.pass(STEP)
    await null
    if (t % Math.round(60_000 / STEP) === 0)
      seen.marks.push({ ...pretend.done })
  }
  return seen
}

/** What a champion gets in games that it has not seen, on the scale of the app, as an average over the last three. */
function strengthAt(seed, done) {
  const { SCALES } = scales
  const each = env.GOAL_NAMES.map((goal) => {
    const last = grown(goal, seed).generations.slice(
      Math.max(0, done[goal] - 3),
      done[goal]
    )
    const flights = last.flatMap(({ champion }) => {
      const network = networkOf(champion)
      return Array.from({ length: 16 }, (_, i) =>
        env.flyForGoal(network, env.GOALS[goal], `fresh-${i}`)
      )
    })
    const average = flights.reduce((a, b) => a + b, 0) / flights.length
    return (average - SCALES[goal].average) / SCALES[goal].spread
  })
  return each.reduce((a, b) => a + b, 0) / each.length
}
const scales = await import(`${app}fleet.ts`)

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length
const percent = (x) => `${(100 * x).toFixed(0)}%`

console.log(
  `${workers} workers. Generations in 4 seconds, when only this population learns / when all three do:`
)
for (const goal of env.GOAL_NAMES) {
  const at = (from, to) =>
    mean(
      seeds.split(',').flatMap((seed) =>
        grown(goal, seed)
          .generations.slice(from, to)
          .map((g) => g.time(workers))
      )
    )
  const cells = [
    [0, 5],
    [5, 20],
    [20, 40],
    [40, 70],
    [70, 100],
  ].map(
    ([from, to]) =>
      `${from + 1}-${to}: ${(4000 / at(from, to)).toFixed(1)} / ${(4000 / 3 / at(from, to)).toFixed(1)}`
  )
  console.log(`${goal.padEnd(11)}${cells.join('   ')}`)
}
for (const always of [false, true]) {
  const runs = []
  for (const seed of seeds.split(','))
    runs.push({ seed, ...(await play(seed, always)) })
  console.log(
    always
      ? '\nlearning all the time'
      : `\nlearning on a death, ${opponents} opponents`
  )
  if (!always) {
    console.log(
      `deaths a minute ${(mean(runs.map((r) => r.deaths)) / minutes).toFixed(1)}, somebody is away ${percent(mean(runs.map((r) => r.away)))} of the time, workers busy ${percent(mean(runs.map((r) => r.busy)))}, busy while nobody is away ${percent(mean(runs.map((r) => r.late)))}`
    )
  }
  for (let minute = 1; minute <= minutes; minute++) {
    const done = runs.map(({ marks }) => marks[minute - 1])
    const each = env.GOAL_NAMES.map((goal) =>
      mean(done.map((d) => d[goal])).toFixed(0)
    )
    const strengths = runs.map(({ seed }, i) => strengthAt(seed, done[i]))
    console.log(
      `minute ${minute}: generations ${each.join(' / ')}, strength ${mean(strengths).toFixed(1)} (${strengths.map((x) => x.toFixed(1)).join(' ')})`
    )
  }
}
