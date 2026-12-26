import {
  type AgentFn,
  DEFAULT_SIMULATION,
  type SimulationConfig,
  simulateGame,
} from '@heygrady/hexagonoids-environment'
import type { StaticExecutor } from '@neat-evolution/executor'

import { mean } from '../../evaluation/metrics.js'

export const DEFAULT_EXAM_GAMES = 100

/** Who flies. An agent can keep notes, so every game gets a new one. */
export interface Candidate {
  name: string
  createAgent: () => AgentFn
  executor?: StaticExecutor
}

/** How a pilot does in whole games. Every number but `games` is an average. */
export interface ExamResult {
  name: string
  games: number
  points: number
  /** Standard error of `points`. The true average is most likely within twice this. */
  pointsError: number
  seconds: number
  crashes: number
  /** Other ships shot down in a minute in the air. */
  killsPerMinute: number
  /** Share of the shots that hit a rock or a ship. */
  hitsPerShot: number
  /** Share of the time in the air in which the ship moved. */
  moving: number
  /** Share of the time that each button is down. */
  held: { thrust: number; fire: number; left: number; right: number }
  /** Buttons pressed in a second. People manage about 10. */
  pressesPerSecond: number
  /** Share of the games that ran out of time, not out of lives. */
  outOfTime: number
}

const BUTTONS = ['thrust', 'fire', 'left', 'right'] as const

/** The games of an exam. The same name and number always give the same games. */
export const examSeeds = (games: number, seed = 'exam'): string[] =>
  Array.from({ length: games }, (_, index) => `${seed}-${index}`)

/** Lets a pilot fly one whole game for each seed, in Play, or in the arena when `config.others` is above 0. */
export function examine(
  { name, createAgent, executor }: Candidate,
  seeds: readonly string[],
  config: Partial<SimulationConfig> = {}
): ExamResult {
  const simulation: SimulationConfig = { ...DEFAULT_SIMULATION, ...config }
  let presses = 0
  const runs = seeds.map((seed) => {
    const agent = createAgent()
    const down = { thrust: false, fire: false, left: false, right: false }
    const counted: AgentFn = (state, playerId, context) => {
      const inputs = agent(state, playerId, context)
      for (const button of BUTTONS) {
        if (inputs[button] && !down[button]) presses++
        down[button] = inputs[button]
      }
      return inputs
    }
    return simulateGame(counted, simulation, seed, executor)
  })

  const points = runs.map(({ score }) => score)
  const average = mean(points)
  const spread = points.reduce((sum, x) => sum + (x - average) ** 2, 0)
  const total = (
    key:
      | 'aliveFrames'
      | 'timeMoving'
      | 'shotsFired'
      | `${(typeof BUTTONS)[number]}Frames`
  ) => runs.reduce((sum, run) => sum + run[key], 0)
  const frames = Math.max(1, total('aliveFrames'))
  const hits = runs.flatMap((run) => run.hits)

  return {
    name,
    games: runs.length,
    points: average,
    pointsError:
      runs.length > 1 ? Math.sqrt(spread / (runs.length - 1) / runs.length) : 0,
    seconds: (total('aliveFrames') * simulation.dtMs) / 1000 / runs.length,
    crashes: mean(runs.map(({ deaths }) => deaths)),
    killsPerMinute:
      hits.filter(({ what }) => what === 'ship').length /
      ((frames * simulation.dtMs) / 60_000),
    hitsPerShot: hits.length / Math.max(1, total('shotsFired')),
    moving: total('timeMoving') / (frames * simulation.dtMs),
    held: {
      thrust: total('thrustFrames') / frames,
      fire: total('fireFrames') / frames,
      left: total('leftFrames') / frames,
      right: total('rightFrames') / frames,
    },
    pressesPerSecond: (presses / frames / simulation.dtMs) * 1000,
    outOfTime: mean(
      runs.map((run) => (run.elapsedTicks >= simulation.maxTicks ? 1 : 0))
    ),
  }
}
