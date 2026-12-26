import type { GameState } from '@heygrady/hexagonoids-engine'
import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import type { StaticExecutor } from '@neat-evolution/executor'

import type { PopulationChoice } from '../menu/settings'
import { createFleet, type FleetProgress } from './fleet'
import { type LearnOnDeath, learnOnDeath } from './learnOnDeath'
import {
  loadHeroes,
  loadNewest,
  type Newest,
  RECENT_SCORES,
} from './savedPopulations'
import { startPopulations } from './startPopulations'

/** What an opponent flies for, for the whole game: they go around the goals. Undefined for a person. */
export function goalOf(playerId: string): GoalName | undefined {
  const [, number] = /^opponent-(\d+)$/.exec(playerId) ?? []
  return GOAL_NAMES[(Number(number) - 1) % GOAL_NAMES.length]
}

/** The goals of so many opponents. */
export const goalsOf = (opponents: number): GoalName[] =>
  GOAL_NAMES.slice(0, opponents)

/** The pilots of a visit to the arena, and what they learn there. */
export interface ArenaPilots {
  /** A network for a new ship. Without one, the rule-based pilot flies. */
  pick: (playerId: string) => StaticExecutor | undefined
  /** Call this after each step of the game. */
  look: (state: GameState) => void
  /** The game stands still, or is over. */
  rest: () => void
  /** Resolves when everything is saved and the workers are gone. */
  end: () => Promise<void>
}

/**
 * - `current`: the populations that go on from the last visit.
 * - `fresh`: populations that start from nothing, and of which nothing is saved. Make new pilots for each game.
 * - `heroes`: the best pilots of the current populations so far. They learn nothing, so no worker starts. For a goal
 *   without heroes, the newest pilot flies.
 */
export function createArenaPilots(
  population: PopulationChoice,
  onProgress: (progress: FleetProgress) => void
): ArenaPilots {
  const fleet = createFleet(onProgress)
  const scores = new Map<GoalName, number[]>()
  let learning: LearnOnDeath | undefined

  const setNewest = (goal: GoalName, newest: Newest) => {
    scores.set(goal, newest.scores)
    fleet.setNewest(goal, newest.champion, newest.scores)
  }
  const load = async (goal: GoalName) => {
    const heroes = population === 'heroes' ? await loadHeroes(goal) : []
    const newest = heroes.length > 0 ? undefined : await loadNewest(goal)
    // By now the population can be further than what was saved.
    if (scores.has(goal)) return
    if (newest !== undefined) setNewest(goal, newest)
    else if (heroes.length > 0) fleet.setHeroes(goal, heroes)
  }

  if (population !== 'fresh') for (const goal of GOAL_NAMES) void load(goal)
  if (population !== 'heroes') {
    const isFresh = population === 'fresh'
    learning = learnOnDeath({
      start: startPopulations,
      populationOf: (playerId) => {
        const goal = goalOf(playerId)
        return goal && isFresh ? `fresh:${goal}` : goal
      },
      onChampion: (name, champion) => {
        const goal = GOAL_NAMES.find((goal) => name.endsWith(goal))
        if (goal === undefined) return
        const all = [champion.fitness, ...(scores.get(goal) ?? [])]
        setNewest(goal, { champion, scores: all.slice(0, RECENT_SCORES) })
      },
    })
  }

  return {
    pick: (playerId) => {
      const goal = goalOf(playerId)
      return goal && fleet.pick(goal)
    },
    look: (state) => learning?.look(state),
    rest: () => learning?.rest(),
    end: async () => learning?.end(),
  }
}
