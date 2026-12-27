import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'

/** How many different networks fly for a population that has all ships of a game. */
export const CREW = 8

/** What this needs to know of a network in a saved population. */
interface SavedOrganism {
  genome: unknown
  organismState: { fitness?: number | null | undefined }
}

/**
 * The networks that fly for a population from the start of a visit, the best first. This is the only place that chooses them.
 *
 * They are the best of the last generation. In a measurement they flew as well as its last eight champions, and any two of them
 * pressed different keys in at least one of six moments.
 */
export function pickCrew({
  champion,
  population,
}: EvolutionCheckpoint): Champion[] {
  const species = population.factoryOptions?.species ?? []
  return species
    .flatMap(([, { organisms }]) => organisms as SavedOrganism[])
    .map(({ genome, organismState: { fitness } }) => ({
      ...champion,
      fitness: fitness ?? 0,
      genome: { ...champion.genome, factoryOptions: genome },
    }))
    .toSorted((a, b) => b.fitness - a.fitness)
    .slice(0, CREW)
}
