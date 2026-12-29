import type { OptimizerState } from '@heygrady/hexagonoids-demo'
import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import { createStore, delMany, get, keys, setMany } from 'idb-keyval'

import { COLONY_IDS, isColony } from '../worlds/colonies'
import { pickCrew } from './crew'
import { goalOf, type PopulationId } from './populations'
import { networkOf } from './trial'

/**
 * Raise this when a saved population should not go on, because the pilots now see, press or score something else.
 * The arena then starts with a new one. A new neat-js needs nothing here: it refuses what it cannot read.
 */
const VERSION = 4

/** Made at the first use, because a browser can block it. */
let store: ReturnType<typeof createStore> | undefined
const pilots = () =>
  (store ??= createStore('hexagonoids-pilots', 'populations'))

const keyOf = (what: 'population' | 'newest', id: PopulationId) =>
  what === 'population' ? `${id}-${VERSION}` : `newest-${id}-${VERSION}`

/** The population on Home that another one began as a copy of, and how many generations that had then. */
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
  /** Optional SNES optimizer state for resuming hybrid CPPN → SNES polishing. */
  optimizerState?: OptimizerState
}

/**
 * How many of these averages count. One alone jumps by luck, see `TRIAL_FLIGHTS`.
 */
export const RECENT_AVERAGES = 10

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
 * then it is the one of Home with the same goal.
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
 * Gives populations other names, with the time in them, so that nothing takes their places. Pilots can have evolved for days, so nothing
 * here ever removes any. With their old names they would fly again: `kept-2026-12-26T09:30:00.000Z-pale-3` was `pale-3`.
 */
async function putAside(ids: readonly PopulationId[]): Promise<void> {
  const names = ids.flatMap((id) => [
    keyOf('population', id),
    keyOf('newest', id),
  ])
  const saved = new Set(await keys<string>(pilots()))
  const old = names.filter((name) => saved.has(name))
  const now = new Date().toISOString()
  const kept = await Promise.all(
    old.map(async (name): Promise<[string, unknown]> => [
      `kept-${now}-${name}`,
      await get(name, pilots()),
    ])
  )
  // If there is no room for the copies, this throws, and everything stays where it was.
  await setMany(kept, pilots())
  await delMany(old, pilots())
}

/** A new neat-js can refuse an old population, and then a new one begins in its place. */
async function isRefused(
  id: PopulationId,
  { generation }: EvolutionCheckpoint
): Promise<boolean> {
  const old = await get<Newest>(keyOf('newest', id), pilots())
  return old !== undefined && old.champion.generation > generation
}

export const savePopulation = (
  id: PopulationId,
  population: EvolutionCheckpoint,
  about: Omit<Newest, 'champion'>
): Promise<void> =>
  save(async () => {
    if (await isRefused(id, population)) await putAside([id])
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

/** Puts the populations of Home and of all worlds aside. The next ones start from nothing. */
export async function resetPopulations(): Promise<void> {
  await save(() => putAside([...GOAL_NAMES, ...COLONY_IDS]))
}
