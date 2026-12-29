import type { AnyGenome, GenomeEntry } from '@neat-evolution/core'
import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, test, vi } from 'vite-plus/test'

import { rankPlayers } from '../src/rankPlayers.js'
import { ReplayTournament } from '../src/ReplayTournament.js'

/**
 * A synthetic agent in a non-transitive co-evolution game (Rock-Paper-Scissors + Dominance):
 * Each agent has a strategy distribution over 3 cyclic actions (R, P, S) plus a 4th "Counter-All"
 * skill level in [0, 1] representing true general competence that beats pure cyclic specialists.
 */
interface Agent {
  /** Preferred cyclic move: 0 = Rock, 1 = Paper, 2 = Scissors. */
  style: number
  /** General skill level in [0, 5] that breaks cyclic chasing. */
  level: number
}

const asGenome = (agent: Agent) => agent as unknown as AnyGenome
const asAgent = (genome: AnyGenome | undefined) =>
  genome as unknown as Agent | undefined

/**
 * Non-transitive payoff:
 * - Same level: pure Rock-Paper-Scissors (0 beats 2, 1 beats 0, 2 beats 1) -> 1 / 0.5 / 0.
 * - Higher level beats lower level (monotonic progress when skill improves), with a small
 *   RPS bonus so a specialist can still upset a same-level opponent.
 * - Random opponent (`undefined`): plays a random cyclic move at level 0.
 */
function rpsPayoff(
  player: Agent,
  opponent: Agent | undefined,
  seed: string
): number {
  const rng = createRNG(seed)
  const opp: Agent = opponent ?? {
    style: rng.genIntRange(0, 3),
    level: 0,
  }
  if (player.level > opp.level) return 1
  if (player.level < opp.level) return 0
  const diff = (player.style - opp.style + 3) % 3
  if (diff === 1) return 1
  if (diff === 2) return 0
  return 0.5
}

const contextOf = (seed: string): EvaluationSchedulerContext<AnyGenome> => ({
  parallelism: 1,
  evaluateIndependent: vi.fn(),
  evaluateIndependentBatch: vi.fn(),
  evaluateGroup: vi.fn(),
  rng: createRNG(seed),
})

describe('non-transitive co-evolution', () => {
  test('ReplayTournament breaks Rock-Paper-Scissors cycles and climbs monotonically', async () => {
    const rng = createRNG('coev-rps')
    const tournament = new ReplayTournament({
      seats: 2,
      matches: 60,
      maxChampions: 20,
      play: (players, matches) =>
        matches.map(({ seed, opponents: [opponent] }) =>
          players.map((player) => {
            const p = asAgent(player)
            if (p === undefined) return 0
            return rpsPayoff(p, asAgent(opponent), seed)
          })
        ),
    })

    // Start with a monomorphic population of level-0 Rock players
    const popSize = 24
    let population: Agent[] = Array.from({ length: popSize }, () => ({
      style: 0,
      level: 0,
    }))
    const generationChampions: Agent[] = []

    for (let gen = 0; gen < 25; gen++) {
      const entries: GenomeEntry<AnyGenome>[] = population.map((agent, i) => [
        0,
        i,
        asGenome(agent),
      ])
      const fitness = new Array<number>(popSize).fill(0)
      for await (const [, organism, score] of tournament.evaluate(
        contextOf(`gen-${gen}`),
        entries
      )) {
        fitness[organism] = score
      }

      // Record best agent of this generation (by level, then fitness)
      let bestIdx = 0
      for (let i = 1; i < popSize; i++) {
        if ((fitness[i] ?? 0) > (fitness[bestIdx] ?? 0)) bestIdx = i
      }
      const best = population[bestIdx]
      if (best !== undefined) generationChampions.push(best)

      // Fitness-proportionate selection + mutation (can switch RPS style or occasionally level up)
      const totalFit = fitness.reduce((a, b) => a + Math.max(0, b), 0)
      const nextPop: Agent[] = []
      // Keep top 2 elites
      const ranked = [...fitness.keys()].sort(
        (a, b) => (fitness[b] ?? 0) - (fitness[a] ?? 0)
      )
      for (const idx of ranked.slice(0, 2)) {
        const elite = population[idx]
        if (elite !== undefined) nextPop.push({ ...elite })
      }
      while (nextPop.length < popSize) {
        let pick = rng.gen() * (totalFit || 1)
        let parent = population[0] ?? { style: 0, level: 0 }
        for (let i = 0; i < popSize; i++) {
          pick -= Math.max(0, fitness[i] ?? 0)
          if (pick <= 0) {
            parent = population[i] ?? parent
            break
          }
        }
        const child: Agent = { ...parent }
        const roll = rng.gen()
        if (roll < 0.3) {
          // Mutate cyclic style (Rock / Paper / Scissors)
          child.style = rng.genIntRange(0, 3)
        } else if (roll < 0.4 && child.level < 5) {
          // Rare skill breakthrough
          child.level += 1
        }
        nextPop.push(child)
      }
      population = nextPop
    }

    // Verify population climbed out of level-0 RPS cycling to high level
    const finalMeanLevel =
      population.reduce((sum, a) => sum + a.level, 0) / population.length
    expect(finalMeanLevel).toBeGreaterThanOrEqual(3.5)

    // Cross-generation rating via rankPlayers confirms late champions beat early champions
    const milestones = [
      generationChampions[0],
      generationChampions[10],
      generationChampions[24],
    ].filter((a): a is Agent => a !== undefined)

    const pairwise = milestones.map((a, i) =>
      milestones.map((b, j) =>
        i === j ? 0 : rpsPayoff(a, b, `eval-${i}-${j}`)
      )
    )
    const ratings = rankPlayers(pairwise, { mode: 'pairwise' })
    expect(ratings[2]).toBeGreaterThan(ratings[0] ?? 0)
  })
})
