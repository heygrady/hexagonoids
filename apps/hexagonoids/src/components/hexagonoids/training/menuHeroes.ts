import type { GoalName } from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'
import type { StaticExecutor } from '@neat-evolution/executor'

import menuHeroesData from './menuHeroes.json'
import { goalOf, type PopulationId } from './populations'
import { networkOf } from './trial'

const HERO_CHAMPIONS: Record<GoalName, Champion> =
  menuHeroesData as unknown as Record<GoalName, Champion>

const hydrated = new Map<GoalName, StaticExecutor | null>()

/**
 * Returns the lazily hydrated pre-baked CPPN hero network for a training goal.
 * Returns `undefined` if hydration fails (for example, in unit tests that stub `networkOf`).
 */
export function getMenuHero(goal: GoalName): StaticExecutor | undefined {
  const cached = hydrated.get(goal)
  if (cached !== undefined) return cached ?? undefined
  const champion = HERO_CHAMPIONS[goal]
  try {
    const network = networkOf(champion)
    hydrated.set(goal, network ?? null)
    return network ?? undefined
  } catch {
    hydrated.set(goal, null)
    return undefined
  }
}

/**
 * Returns the pre-baked CPPN hero matching a colony or Home population's goal.
 */
export function getMenuHeroForPopulation(
  id: PopulationId
): StaticExecutor | undefined {
  return getMenuHero(goalOf(id))
}

/** Clears cached hydrated executors (useful for tests). */
export function clearMenuHeroCache(): void {
  hydrated.clear()
}
