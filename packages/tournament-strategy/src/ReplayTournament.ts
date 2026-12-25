import type {
  AnyGenome,
  FitnessData,
  GenomeEntries,
} from '@neat-evolution/core'
import type {
  EvaluationSchedule,
  EvaluationSchedulerContext,
} from '@neat-evolution/evaluation-schedule'

import { drawMatches } from './drawMatches.js'
import type { Match, Results } from './Match.js'
import { pickReplays } from './pickReplays.js'
import { shareCredit } from './shareCredit.js'

/** The most of a generation's matches that may be old ones. */
const REPLAYED = 1 / 2

/** How many earlier champions are kept as opponents. */
const CHAMPIONS = 100

export interface ReplayTournamentOptions<G extends AnyGenome = AnyGenome> {
  /** Plays every match with every player. The context can do that in workers. */
  play: (
    players: readonly G[],
    matches: readonly Match<G>[],
    context: EvaluationSchedulerContext<G>
  ) => Results | Promise<Results>
  /** How many players a match has. */
  seats: number
  /** How many matches each player plays in a generation. More is steadier, and takes longer. */
  matches: number
}

interface SavedTournament {
  /** The champions, and after them opponents that only an old match still needs. */
  genomes: unknown[]
  champions: number
  /** An opponent is its place in `genomes`, or -1 for one that acts at random. */
  replays: { seed: string; seat: number; opponents: number[] }[]
}

/**
 * Scores a population by matches. Everybody plays the same ones, and those that the good players
 * lost come back in the next generation.
 *
 * It only needs to know how each match went. The fitness says how a player did among the others of
 * its generation, and 1 is average. So the fitness of two generations cannot be compared.
 */
export class ReplayTournament<
  G extends AnyGenome = AnyGenome,
> implements EvaluationSchedule<G> {
  private readonly options: ReplayTournamentOptions<G>
  private champions: G[] = []
  private replays: Match<G>[] = []

  constructor(options: ReplayTournamentOptions<G>) {
    this.options = options
  }

  async *evaluate(
    context: EvaluationSchedulerContext<G>,
    genomeEntries: GenomeEntries<G>
  ): AsyncIterable<FitnessData> {
    const { play, seats, matches: count } = this.options
    const { champions, replays } = this
    const entries = [...genomeEntries]
    const players = entries.map(([, , genome]) => genome)
    const matches = [
      ...replays,
      ...drawMatches(
        { count: count - replays.length, seats, champions },
        context.rng
      ),
    ]

    const results = await play(players, matches, context)
    const credit = shareCredit(results)
    this.replays = pickReplays(results, credit, count * REPLAYED).flatMap(
      (index) => matches[index] ?? []
    )

    const champion = players[credit.indexOf(Math.max(...credit))]
    if (champion !== undefined) champions.push(champion)
    if (champions.length > CHAMPIONS) {
      champions.splice(context.rng.genIntRange(0, champions.length), 1)
    }

    for (const [index, [species, organism]] of entries.entries()) {
      yield [species, organism, credit[index] ?? 0]
    }
  }

  save(saveGenome: (genome: AnyGenome) => unknown): SavedTournament {
    const { champions, replays } = this
    const genomes = [...new Set([...champions, ...replays.flatMap(needed)])]
    const place = new Map(genomes.map((genome, index) => [genome, index]))
    return {
      genomes: genomes.map(saveGenome),
      champions: champions.length,
      replays: replays.map(({ opponents, ...match }) => ({
        ...match,
        opponents: opponents.map((genome) =>
          genome === undefined ? -1 : (place.get(genome) ?? -1)
        ),
      })),
    }
  }

  restore(
    saved: unknown,
    loadGenome: (savedGenome: unknown) => AnyGenome
  ): void {
    // The session hands back only what `save` gave it.
    const { champions, replays, ...rest } = saved as SavedTournament
    const genomes = rest.genomes.map((genome) => loadGenome(genome) as G)
    this.champions = genomes.slice(0, champions)
    this.replays = replays.map(({ opponents, ...match }) => ({
      ...match,
      opponents: opponents.map((place) => genomes[place]),
    }))
  }
}

const needed = <G>({ opponents }: Match<G>): G[] =>
  opponents.filter((genome) => genome !== undefined)
