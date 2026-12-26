// The pilots that `learn.mjs` trained, as the arena of the game gets them.
import { readFileSync } from 'node:fs'

import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

/** How much faster the same generations come than with three workers. Measured with `pool.mjs` on 10 fast and 4 slow cores. */
const SPEED = { 3: 1, 4: 1.3, 6: 1.95, 13: 2.4 }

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

/**
 * The newest three champions of each population, in the order in which ships get them. A `time` is seconds with three
 * workers, or `60@13` for a minute with 13 workers, or `g5` for the fifth generation, or `all`. A population's name is its goal, with
 * the change if it has one: `hunter-second20`.
 */
export function fleetAt(seed, time, populations) {
  const [seconds, workers = 3] = time.split('@').map(Number)
  const isIn = (at) => {
    if (time === 'all') return true
    if (time.startsWith('g'))
      return at.champion.generation <= Number(time.slice(1))
    return at.trained <= seconds * SPEED[workers]
  }
  const newest = populations.map((name) =>
    load(`${name}-${seed}`).filter(isIn).slice(-3).reverse()
  )
  return {
    /** All of them, the oldest first. */
    champions: populations.flatMap((name) =>
      load(`${name}-${seed}`)
        .filter(isIn)
        .map(({ champion }) => ({
          ...champion,
          executor: championExecutor(algorithms.NEAT, champion),
        }))
    ),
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
