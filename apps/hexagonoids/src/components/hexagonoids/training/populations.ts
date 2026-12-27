import {
  EARTH,
  type GameState,
  type PlayerState,
  type WorldId,
} from '@heygrady/hexagonoids-engine'
import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'

import { nextEnvoys } from '../league/league'
import type { PopulationChoice } from '../menu/settings'
import {
  COLONY_IDS,
  type ColonyId,
  COLONIES,
  isColony,
} from '../worlds/colonies'

/**
 * The populations that go on from visit to visit. Each colony has one, with the name of its world. The three of Earth have the
 * names of their goals. They were there first, and the first pilots of the colonies are copies of them.
 */
export type PopulationId = GoalName | ColonyId

/** What the pilots of a population are trained for. */
export const goalOf = (id: PopulationId): GoalName =>
  isColony(id) ? COLONIES[id].goal : id

/** Whose pilots fly for a player. Opponents who are from Earth go around the goals. Undefined for a person. */
export function populationOf({
  from,
  id,
  opponent,
}: Pick<PlayerState, 'from' | 'id' | 'opponent'>): PopulationId | undefined {
  if (!opponent) return undefined
  if (isColony(from)) return from
  // They have the names `opponent-1`, `opponent-2` and so on.
  const number = Number(id.split('-').at(-1))
  return GOAL_NAMES[(number - 1) % GOAL_NAMES.length]
}

/** What decides whose pilots fly in a game. */
export interface GamePlan {
  game: GameState['mode']
  world: WorldId
  population: PopulationChoice
}

/** Whether the opponents come to Earth from the colonies. Pilots who start from nothing are from nowhere. */
export const hasEnvoys = ({ game, world, population }: GamePlan): boolean =>
  game === 'arena' && world === EARTH.id && population !== 'fresh'

/** All populations that can have ships in a game like this. */
export function crewsOf(plan: GamePlan): readonly PopulationId[] {
  if (isColony(plan.world)) return [plan.world]
  return hasEnvoys(plan) ? COLONY_IDS : GOAL_NAMES
}

/** The populations that would have ships in the next game with so many opponents. */
export const nextCrews = (plan: GamePlan, opponents: number) =>
  hasEnvoys(plan) ? nextEnvoys(opponents) : crewsOf(plan).slice(0, opponents)

/** The populations that have ships in the game that is on. Empty without opponents. */
export function crewsIn({
  players,
}: Pick<GameState, 'players'>): PopulationId[] {
  const all = [...players.values()].map(populationOf)
  return [...new Set(all.filter((id) => id !== undefined))]
}
