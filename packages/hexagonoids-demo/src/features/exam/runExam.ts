import { createRulePilot, type Pilot } from '@heygrady/hexagonoids-engine'
import {
  type AgentFn,
  createNeatAgent,
  doNothingAgent,
  randomAgent,
} from '@heygrady/hexagonoids-environment'

import { loadGenome } from '../../persistence/loadGenome.js'
import {
  type Candidate,
  DEFAULT_EXAM_GAMES,
  type ExamResult,
  examine,
  examSeeds,
} from './examine.js'

export interface ExamOptions {
  /** Files with trained networks. */
  paths?: string[]
  games?: number
  /** Another name gives other games. */
  seed?: string
  /** Other ships, with rule-based pilots. With more than 0 the games are in the arena. */
  others?: number
  /** Hears of each pilot as soon as its games are over. */
  onResult?: (result: ExamResult) => void
}

/** The arena's opponent. It draws its habits from the game's random numbers, so it is made with the game. */
const createRuleAgent = (): AgentFn => {
  let pilot: Pilot | undefined
  return (state, playerId, { rng }) =>
    (pilot ??= createRulePilot(rng)).fly(state, playerId)
}

/** The pilots that every agent is compared with. */
export const examReferences: Candidate[] = [
  { name: 'nothing', createAgent: () => doNothingAgent },
  { name: 'random', createAgent: () => randomAgent },
  { name: 'rule-based', createAgent: createRuleAgent },
]

/** Whole games on the same seeds for the references and for each saved network. */
export function runExam(options: ExamOptions = {}): ExamResult[] {
  const seeds = examSeeds(options.games ?? DEFAULT_EXAM_GAMES, options.seed)
  const networks = (options.paths ?? []).map((path): Candidate => {
    const { executor } = loadGenome(path)
    return { name: path, createAgent: createNeatAgent, executor }
  })
  return [...examReferences, ...networks].map((candidate) => {
    const result = examine(candidate, seeds, { others: options.others ?? 0 })
    options.onResult?.(result)
    return result
  })
}

const percent = (share: number) => `${Math.round(share * 100)}%`

export const formatExamResult = (result: ExamResult): string =>
  [
    `${result.name}:`,
    `${Math.round(result.points)} points (± ${Math.round(2 * result.pointsError)}),`,
    `${Math.round(result.seconds)} s in the air,`,
    `${result.crashes.toFixed(1)} crashes,`,
    `${result.killsPerMinute.toFixed(1)} ships shot down a minute,`,
    `moving ${percent(result.moving)} of the time,`,
    `${percent(result.outOfTime)} out of time,`,
    `${percent(result.hitsPerShot)} of shots hit,`,
    `${result.pressesPerSecond.toFixed(1)} presses a second,`,
    `thrust ${percent(result.held.thrust)}, fire ${percent(result.held.fire)},`,
    `left ${percent(result.held.left)}, right ${percent(result.held.right)}`,
  ].join(' ')
