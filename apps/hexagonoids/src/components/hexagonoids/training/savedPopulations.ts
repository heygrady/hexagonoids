import type { GoalName } from '@heygrady/hexagonoids-environment'
import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import {
  clear,
  createStore,
  delMany,
  get,
  keys,
  set,
  setMany,
} from 'idb-keyval'

import { type Hero, networkOf } from './heroes'

/**
 * Raise this when a saved population should not go on, because the pilots now see, press or score something else.
 * The arena then starts with a new one. A new neat-js needs nothing here: it refuses what it cannot read.
 */
const VERSION = 2

/** Made at the first use, because a browser can block it. */
let store: ReturnType<typeof createStore> | undefined
const pilots = () =>
  (store ??= createStore('hexagonoids-pilots', 'populations'))

const keyOf = (what: 'population' | 'newest' | 'heroes', goal: GoalName) =>
  what === 'population' ? `${goal}-${VERSION}` : `${what}-${goal}-${VERSION}`

/** The newest pilot of a population, and how good its last champions were. */
export interface Newest {
  champion: Champion
  /** What the last champions scored in training, the newest first. */
  scores: number[]
}

/**
 * How many of these scores count. A champion's score jumps by luck, and with 10 of them the strength of pilots that were as
 * good as before still fell by up to 0.4.
 */
export const RECENT_SCORES = 30

/** Forget the populations of other versions, which nothing reads any more. */
async function dropOldOnes(): Promise<void> {
  const all = await keys<string>(pilots())
  const old = all.filter((key) => !key.endsWith(`-${VERSION}`))
  if (old.length > 0) await delMany(old, pilots())
}

/** A population is 650 kB of text, and 130 kB like this. */
const pack = (text: string): Promise<ArrayBuffer> =>
  new Response(
    new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  ).arrayBuffer()

const unpack = (bytes: ArrayBuffer): Promise<string> =>
  new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  ).text()

/** Undefined when there is nothing, or nothing that can be read. */
async function load<Value>(key: string): Promise<Value | undefined> {
  try {
    await dropOldOnes()
    return await get<Value>(key, pilots())
  } catch {
    return undefined
  }
}

/** Without storage, or when it is full, the pilots learn on and are lost when the page closes. */
async function save(write: () => Promise<void>): Promise<void> {
  try {
    await write()
  } catch (error) {
    console.warn('The pilots of the arena could not be saved.', error)
  }
}

/** A saved population, for a session to check. */
export async function loadPopulation(goal: GoalName): Promise<unknown> {
  const bytes = await load<ArrayBuffer>(keyOf('population', goal))
  try {
    return bytes && JSON.parse(await unpack(bytes))
  } catch {
    return undefined
  }
}

/** Another version of neat-js may have saved it. */
const canFly = ({ champion }: { champion: Champion }) => {
  try {
    networkOf(champion)
    return true
  } catch {
    return false
  }
}

/** Its newest pilot, without the whole population. */
export async function loadNewest(goal: GoalName): Promise<Newest | undefined> {
  const newest = await load<Newest>(keyOf('newest', goal))
  return newest && canFly(newest) ? newest : undefined
}

export const savePopulation = (
  goal: GoalName,
  population: EvolutionCheckpoint,
  scores: number[]
): Promise<void> =>
  save(async () => {
    const newest: Newest = { champion: population.champion, scores }
    const bytes = await pack(JSON.stringify(population))
    await setMany(
      [
        [keyOf('population', goal), bytes],
        [keyOf('newest', goal), newest],
      ],
      pilots()
    )
  })

/** The best pilots of all generations so far, the best first. */
export const loadHeroes = async (goal: GoalName): Promise<Hero[]> =>
  ((await load<Hero[]>(keyOf('heroes', goal))) ?? []).filter(canFly)

export const saveHeroes = (goal: GoalName, heroes: Hero[]): Promise<void> =>
  save(() => set(keyOf('heroes', goal), heroes, pilots()))

/** Forgets the populations and the heroes. */
export async function clearPopulations(): Promise<void> {
  try {
    await clear(pilots())
  } catch {
    // Without storage there is nothing to clear.
  }
}
