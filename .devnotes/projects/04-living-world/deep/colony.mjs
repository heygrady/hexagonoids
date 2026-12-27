// node colony.mjs [--flights 200] <world> <run>@<generation> ...
// How good are pilots on a world, wherever they learned? The newest ten champions up to that generation fly full turns of four ships there,
// with rule-based pilots, as many at once as the arena of that world has in training. The first line is a rule-based pilot.
import { championsUntil, pilotsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

const words = process.argv.slice(2)
const i = words.indexOf('--flights')
const count = i < 0 ? 200 : Number(words.splice(i, 2)[1])
const [world, ...runs] = words
useBuild('worlds')
const { engine, mean, rule, sd } =
  await import('../../03-hexagonoids-training/pilots.mjs')
const { live } = await import('./world.mjs')
const SHIPS = engine.PLAYER_STARTING_LIVES + 1
const { radius } = engine.worldOf(world)
const seats = Math.max(
  3,
  Math.min(10, Math.round((10 * radius) / engine.worldOf('home').radius))
)

const row = (name, pilots) => {
  const flights = [0, 1, 2, 3].flatMap(
    (part) =>
      live(
        Array.from(
          { length: count / 4 },
          (_, k) => pilots[(4 * k + part) % pilots.length]
        ),
        `colony-${part}`,
        {
          world,
          seats,
          residents: Array(seats - 2).fill(rule),
          ships: SHIPS,
          maxSeconds: 400,
        }
      ).flights
  )
  const points = flights.map(({ hits }) =>
    hits.reduce((sum, hit) => sum + hit.points, 0)
  )
  const minutes = mean(flights.map((x) => x.timeAlive)) / 60_000
  console.log(
    `${world.padEnd(7)} ${name.padEnd(26)} ${mean(points).toFixed(0).padStart(6)} ±${(sd(points) / Math.sqrt(points.length)).toFixed(0).padEnd(4)} points ${((60 * minutes) / mean(flights.map((x) => x.crashes))).toFixed(0).padStart(4)} s ${(mean(flights.map((x) => x.intoRocks)) / minutes).toFixed(2).padStart(6)} into rocks a minute`
  )
}
row('rule-based', [rule])
for (const word of runs) {
  const [run, generation] = word.split('@')
  const pilotOf = await pilotsOf(run)
  row(
    word,
    championsUntil(run, generation)
      .slice(-10)
      .map(({ champion }) => pilotOf(champion))
  )
}
