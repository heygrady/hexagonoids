// node heroes.mjs [--seeds 1,2,3] [--goals miner,hunter,generalist] [--games 40] [--opponents 4] [--person still] <time> ...
// What a person meets in the arena after so much learning. A <time> is seconds with four workers, or `60@13` for a
// minute with 13 workers, or `g5` for the fifth generation. `rule` is an arena of rule-based pilots. The heroes come
// from `learn.mjs`, and take turns as in the game (`training/fleet.ts` in the app). The rule-based pilot takes the person's
// place, because it makes about as many points in Play as the owner of the game. `still` is a gun that never moves.
import { readFileSync } from 'node:fs'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { arena, rates } from './arena.mjs'
import { env, rule, still } from './pilots.mjs'

/** How much faster the same generations come than with four workers. Measured with `pool.mjs` on 10 fast and 4 slow cores. */
const SPEED = { 4: 1, 6: 1.5, 13: 1.85 }

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const seeds = option('seeds', '1,2,3').split(',')
const goals = option('goals', 'miner,hunter,generalist').split(',')
const games = Number(option('games', 40))
const opponents = Number(option('opponents', 4))
const person =
  option('person', 'rule') === 'rule' ? rule : still['holds fire, never moves']

const champions = new Map()
const load = (name) => {
  if (!champions.has(name)) {
    const file = new URL(`out/learn/${name}.jsonl`, import.meta.url)
    const lines = readFileSync(file, 'utf8').trim().split('\n')
    champions.set(
      name,
      lines.map((line) => JSON.parse(line))
    )
  }
  return champions.get(name)
}

/** The newest three champions of each population at a time, in the order in which ships get them. */
function fleetAt(seed, time) {
  const [seconds, workers = 4] = time.split('@').map(Number)
  const isIn = time.startsWith('g')
    ? ({ champion }) => champion.generation <= Number(time.slice(1))
    : ({ trained }) => trained <= seconds * SPEED[workers]
  const newest = goals.map((goal) =>
    load(`${goal}-${seed}`).filter(isIn).slice(-3).reverse()
  )
  return {
    generations: newest.map(([first]) => first?.champion.generation ?? 0),
    heroes: [0, 1, 2].flatMap((age) =>
      newest.flatMap((list) =>
        list[age] === undefined
          ? []
          : championExecutor(algorithms.NEAT, list[age].champion)
      )
    ),
  }
}

const number = (x, digits = 2) => x.toFixed(digits).padStart(6)
console.log(
  `${'opponents'.padEnd(14)}generations`.padEnd(40),
  'the person: life  kills  shot rock crash | an opponent: life  in motion  kills  of these the person'
)
for (const time of words) {
  const results = seeds.map((seed) => {
    const { heroes, generations } =
      time === 'rule' ? { heroes: [], generations: [] } : fleetAt(seed, time)
    let turn = 0
    const pick = () => heroes[turn++ % heroes.length]
    const played = Array.from({ length: games }, (_, i) =>
      arena(
        `heroes-${seed}-${i}`,
        opponents,
        () => (game) => env.createHeroPilot(pick, rule(game), game),
        person
      )
    )
    return { played, generations }
  })
  const row = (list) => {
    const p = rates(list.map((x) => x.person))
    const o = rates(list.flatMap((x) => x.others))
    return `${number(p.life, 0)} s ${number(p.kills)} ${number(p.shot)}${number(p.rock)}${number(p.crash)} | ${number(o.life, 0)} s ${number(100 * o.moving, 0)}% ${number(o.kills)} ${number(o.prey)}`
  }
  console.log(
    time.padEnd(14),
    results
      .map(({ generations }) => generations.join('/'))
      .join(' ')
      .padEnd(36),
    row(results.flatMap(({ played }) => played)),
    `  life of the person, each seed: ${results.map(({ played }) => rates(played.map((x) => x.person)).life.toFixed(0)).join(' ')}`
  )
}
