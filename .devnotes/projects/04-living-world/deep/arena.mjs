// node arena.mjs [--games 10] [--opponents 4] [--person slow] [--seconds 180] [--at 100] [--build points] <fleet> ...
// A table of what a person meets, as `company.mjs` prints it. A <fleet> is the runs that the opponents come from:
// `game-hunter,game-miner,game-generalist`. Seeds stand after a colon: `game-hunter,game-generalist:1,2`. `rule` is the rule-based pilot.
// The newest three champions up to a generation take turns.
const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const build = option('build', 'points')
if (build !== 'now')
  process.env.PACKAGES = new URL(
    `../out/builds/${build}/node_modules/@heygrady`,
    import.meta.url
  ).href
const { championExecutor } = await import('@neat-evolution/evolution-session')
const { algorithms } =
  await import('@neat-evolution/evolution-session/algorithms')
const { company, print, slow } =
  await import('../../03-hexagonoids-training/company.mjs')
const { env, rule } = await import('../../03-hexagonoids-training/pilots.mjs')
const { championsOf } = await import('./champions.mjs')

const games = Number(option('games', 10))
const opponents = Number(option('opponents', 4))
const seconds = Number(option('seconds', 180))
const at = Number(option('at', 1e9))
const person = option('person', 'rule') === 'slow' ? slow : rule

const played = words.map((fleet) => {
  const [runs, seeds = '1'] = fleet.split(':')
  return seeds.split(',').map((seed) => {
    const newest = runs.split(',').map((run) =>
      championsOf(`${run}-${seed}`)
        .filter(({ champion }) => champion.generation <= at)
        .slice(-3)
        .reverse()
    )
    const heroes = [0, 1, 2].flatMap((age) =>
      newest.flatMap((list) =>
        list[age] ? championExecutor(algorithms.NEAT, list[age].champion) : []
      )
    )
    let turn = 0
    const pick = () => heroes[turn++ % heroes.length]
    return Array.from({ length: games }, (_, i) =>
      company(
        `arena-${seed}-${i}`,
        opponents,
        () => (game) =>
          fleet === 'rule'
            ? rule(game)
            : env.createHeroPilot(pick, rule(game), game),
        person,
        seconds
      )
    )
  })
})
print(
  words.map((fleet) => fleet.slice(0, 28)),
  played
)
