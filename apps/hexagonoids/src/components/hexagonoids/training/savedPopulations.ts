import type { GoalName } from '@heygrady/hexagonoids-environment'
import type { EvolutionCheckpoint } from '@neat-evolution/evolution-session'
import { clear, createStore, delMany, get, keys, set } from 'idb-keyval'

/**
 * Raise this when a saved population should not go on, because the pilots now see, press or score something else.
 * The arena then starts with a new one. A new neat-js needs nothing here: it refuses what it cannot read.
 */
const VERSION = 2

/** Made at the first use, because a browser can block it. */
let store: ReturnType<typeof createStore> | undefined
const pilots = () =>
  (store ??= createStore('hexagonoids-pilots', 'populations'))

const keyOf = (goal: GoalName) => `${goal}-${VERSION}`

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

/** What was saved, for a session to check. Undefined when there is nothing, or nothing that can be read. */
export async function loadPopulation(goal: GoalName): Promise<unknown> {
  try {
    await dropOldOnes()
    const bytes = await get<ArrayBuffer>(keyOf(goal), pilots())
    return bytes && JSON.parse(await unpack(bytes))
  } catch {
    return undefined
  }
}

/** Without storage, or when it is full, the pilots learn on and are lost when the page closes. */
export async function savePopulation(
  goal: GoalName,
  population: EvolutionCheckpoint
): Promise<void> {
  try {
    const bytes = await pack(JSON.stringify(population))
    await set(keyOf(goal), bytes, pilots())
  } catch (error) {
    console.warn('The pilots of the arena could not be saved.', error)
  }
}

export async function clearPopulations(): Promise<void> {
  try {
    await clear(pilots())
  } catch {
    // Without storage there is nothing to clear.
  }
}
