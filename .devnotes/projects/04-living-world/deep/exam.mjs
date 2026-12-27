// node exam.mjs [--flights 3000] [--champions 10] <run>[@<generation or 900s>] ...
// The scorecard in one line for each run, and with ten times the flights, to compare runs that differ little. A turn of four ships is off
// by about 70%, so 300 turns are off by 4%, and 3,000 by 1.3%. That is the luck of the exam. Two trainings differ by more.
import { championsUntil, pilotsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const count = Number(option('flights', 3000))
const champions = Number(option('champions', 10))
useBuild('flights')
const { engine, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')
/** Each world has 100 turns. */
const TURNS = 100

for (const word of words) {
  const [run, at = '1e9'] = word.split('@')
  const pilotOf = run === 'rule' ? undefined : await pilotsOf(run)
  const creates =
    run === 'rule'
      ? [rule]
      : championsUntil(run, at)
          .slice(-champions)
          .map(({ champion }) => pilotOf(champion))
  const flights = Array.from(
    { length: Math.ceil(count / TURNS) },
    (_, world) =>
      live(
        Array.from(
          { length: TURNS },
          (_, i) => creates[(world * TURNS + i) % creates.length]
        ),
        `exam-${world}`,
        {
          seats: 10,
          residents: Array(8).fill(rule),
          ships: engine.PLAYER_STARTING_LIVES + 1,
          maxSeconds: 400,
        }
      ).flights
  ).flat()
  const points = flights.map(({ hits }) =>
    hits.reduce((sum, hit) => sum + hit.points, 0)
  )
  const of = (pick) => mean(flights.map(pick))
  const minutes = of((x) => x.timeAlive) / 60_000
  const kinds = (what) =>
    of((x) => x.hits.filter((hit) => hit.what === what).length) / minutes
  console.log(
    `${word.padEnd(28)} ${mean(points).toFixed(0).padStart(6)} \u00b1${(sd(points) / Math.sqrt(points.length)).toFixed(0).padEnd(3)} points  ship lives ${((60 * minutes) / of((x) => x.crashes)).toFixed(0).padStart(3)} s, into rocks ${(of((x) => x.intoRocks) / minutes).toFixed(2)}, a minute: ${kinds('rock').toFixed(1)} rocks, ${kinds('ship').toFixed(1)} ships, ${(of((x) => x.shotsFired) / minutes).toFixed(0)} shots, ${((100 * of((x) => x.hits.length)) / of((x) => x.shotsFired)).toFixed(0)}% hit, moving ${((100 * of((x) => x.timeMoving)) / of((x) => x.timeAlive)).toFixed(0)}%`
  )
}
