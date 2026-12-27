import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import {
  createStore,
  delMany,
  get,
  getMany,
  keys,
  set,
  setMany,
} from 'idb-keyval'

import { isColony } from '../worlds/colonies'
import { pickCrew } from './crew'
import { type Hero, networkOf } from './heroes'
import { goalOf, type PopulationId } from './populations'

/**
 * Raise this when a saved population should not go on, because the pilots now see, press or score something else.
 * The arena then starts with a new one. A new neat-js needs nothing here: it refuses what it cannot read.
 */
const VERSION = 3

/** Made at the first use, because a browser can block it. */
let store: ReturnType<typeof createStore> | undefined
const pilots = () =>
  (store ??= createStore('hexagonoids-pilots', 'populations'))

const keyOf = (what: 'population' | 'newest' | 'heroes', id: PopulationId) =>
  what === 'population' ? `${id}-${VERSION}` : `${what}-${id}-${VERSION}`

/** The population on Earth that another one began as a copy of, and how many generations that had then. */
export interface Origin {
  goal: GoalName
  generations: number
}

/** The newest pilot of a population, and how good its last ones are. */
export interface Newest {
  champion: Champion
  /** What the last champions that had a trial made in it, the newest first. */
  averages: number[]
  /** Undefined when it started from nothing. */
  origin?: Origin
}

/**
 * How many of these averages count. One alone jumps by luck, see `TRIAL_FLIGHTS`.
 */
export const RECENT_AVERAGES = 10

/** The populations of Earth, of any version. The others come from them, so nothing here ever removes them. */
const isOfEarth = (key: string) => {
  const [, id] = /([a-z]+)-\d+$/.exec(key) ?? []
  return GOAL_NAMES.some((goal) => goal === id)
}

/** Remove what is saved of some of the worlds. */
async function removeWorlds(isDue: (key: string) => boolean): Promise<void> {
  const all = await keys<string>(pilots())
  const due = all.filter((key) => !isOfEarth(key) && isDue(key))
  if (due.length > 0) await delMany(due, pilots())
}

/** Forget the worlds of other versions, which nothing reads any more. */
const dropOldOnes = () => removeWorlds((key) => !key.endsWith(`-${VERSION}`))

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

/**
 * Which saved population the pilots of this one come from. A world gets its own when it has learned for the first time. Until
 * then it is the one of Earth with the same goal.
 */
async function sourceOf(id: PopulationId): Promise<PopulationId> {
  const isThere =
    !isColony(id) || (await load(keyOf('newest', id))) !== undefined
  return isThere ? id : goalOf(id)
}

/** A saved population, for a session to check. */
export async function loadPopulation(id: PopulationId): Promise<unknown> {
  const source = await sourceOf(id)
  const bytes = await load<ArrayBuffer>(keyOf('population', source))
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
export async function loadNewest(
  id: PopulationId
): Promise<Newest | undefined> {
  const source = await sourceOf(id)
  const newest = await load<Newest>(keyOf('newest', source))
  if (newest === undefined || !canFly(newest)) return undefined
  if (source === id) return newest
  const { generation } = newest.champion
  return { ...newest, origin: { goal: goalOf(id), generations: generation } }
}

/** Several good networks of a population. This reads all of it. */
export async function loadCrew(id: PopulationId): Promise<Champion[]> {
  const population = await loadPopulation(id)
  try {
    const crew = pickCrew(population as EvolutionCheckpoint)
    return crew.filter((champion) => canFly({ champion }))
  } catch {
    return []
  }
}

/**
 * A new neat-js can refuse an old population, and then a new one begins in its place. On Earth the old one is put aside before
 * that, under the number of its generation.
 */
async function putAside(id: PopulationId, generation: number): Promise<void> {
  const old = await get<Newest>(keyOf('newest', id), pilots())
  const reached = old?.champion.generation ?? 0
  if (isColony(id) || reached <= generation) return
  const all = [
    keyOf('population', id),
    keyOf('newest', id),
    keyOf('heroes', id),
  ]
  const values = await getMany(all, pilots())
  await setMany(
    all.map((key, i) => [`kept-${reached}-${key}`, values[i]]),
    pilots()
  )
}

export const savePopulation = (
  id: PopulationId,
  population: EvolutionCheckpoint,
  about: Omit<Newest, 'champion'>
): Promise<void> =>
  save(async () => {
    await putAside(id, population.generation)
    const newest: Newest = { ...about, champion: population.champion }
    const bytes = await pack(JSON.stringify(population))
    await setMany(
      [
        [keyOf('population', id), bytes],
        [keyOf('newest', id), newest],
      ],
      pilots()
    )
  })

/** The best pilots of all generations so far, the best first. */
export const loadHeroes = async (id: PopulationId): Promise<Hero[]> => {
  const source = await sourceOf(id)
  return ((await load<Hero[]>(keyOf('heroes', source))) ?? []).filter(canFly)
}

export const saveHeroes = (id: PopulationId, heroes: Hero[]): Promise<void> =>
  save(() => set(keyOf('heroes', id), heroes, pilots()))

/** Forgets the pilots of all worlds, but for those of Earth. The worlds begin again with copies of these. */
export async function clearWorlds(): Promise<void> {
  try {
    await removeWorlds(() => true)
  } catch {
    // Without storage there is nothing to clear.
  }
}
