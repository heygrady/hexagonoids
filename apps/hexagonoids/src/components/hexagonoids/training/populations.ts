import type {
  BurstFuel,
  GameState,
  PlayerState,
  WorldId,
} from '@heygrady/hexagonoids-engine'
import {
  GOAL_NAMES,
  type GoalName,
  GOALS,
} from '@heygrady/hexagonoids-environment'

import { nextEnvoys } from '../league/league'
import type { GameType } from '../menu/screenState'
import {
  COLONY_IDS,
  type ColonyId,
  COLONIES,
  isColony,
} from '../worlds/colonies'

/**
 * The populations that go on from visit to visit. Each colony has one, with the name of its world. The three of Home have the
 * names of their goals. They were there first, and the first pilots of the colonies are copies of them.
 */
export type PopulationId = GoalName | ColonyId

/** What the pilots of a population are trained for. */
export const goalOf = (id: PopulationId): GoalName =>
  isColony(id) ? COLONIES[id].goal : id

/** Which kills replenish burst reserve for the pilots of a population. */
export const burstFuelOf = (id: PopulationId): BurstFuel =>
  GOALS[goalOf(id)].burstFuel

/** Assigns ecological burst fuel rules to every player currently in the game. */
export function applyBurstFuel({ players }: Pick<GameState, 'players'>): void {
  for (const player of players.values()) {
    const id = populationOf(player)
    player.burstFuel = id ? burstFuelOf(id) : 'both'
  }
}

/** Whose pilots fly for a player. Opponents who are from Home go around the goals. Undefined for a person. */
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

/**
 * All populations that can have ships in a game. Envoys of all colonies meet in the arena, on whichever world it is. In every other game
 * the pilots are at home.
 */
export function crewsOf(
  game: GameType,
  world: WorldId
): readonly PopulationId[] {
  if (game === 'arena') return COLONY_IDS
  if (game === 'overseer' && world === 'home') return COLONY_IDS
  return isColony(world) ? [world] : GOAL_NAMES
}

/** The populations that would have ships in the next game with so many opponents. */
export const nextCrews = (
  game: GameType,
  world: WorldId,
  opponents: number
): readonly PopulationId[] =>
  game === 'arena'
    ? nextEnvoys(opponents)
    : crewsOf(game, world).slice(0, opponents)

/** The populations that have ships in the game that is on. Empty without opponents. */
export function crewsIn({
  players,
}: Pick<GameState, 'players'>): PopulationId[] {
  const all = [...players.values()].map(populationOf)
  return [...new Set(all.filter((id) => id !== undefined))]
}
