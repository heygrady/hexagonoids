import { championKept, generationDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'
import type { EvolutionSession } from '@neat-evolution/evolution-session'

import type { PopulationId } from '../training/populations'
import type { GenerationReport } from '../training/startPopulations'
import { describeId } from './recordLesson'

/** Each of the first generations is written down, and later every tenth. */
const ALL_UNTIL = 50
const EVERY = 10
/** Every so many generations the best network is kept too. */
const CHAMPION_EVERY = 50

type Watched = Pick<EvolutionSession, 'evolve' | 'onGeneration' | 'population'>

/** What all networks of the living generation got, on average. */
function averageOf({ population }: Watched): number | undefined {
  let [sum, count] = [0, 0]
  for (const { fitness } of population?.organismValues() ?? []) {
    if (typeof fitness !== 'number' || !Number.isFinite(fitness)) continue
    sum += fitness
    count++
  }
  return count === 0 ? undefined : Math.round(sum / count)
}

/** Records what a population learns. Call this when nothing else will change it any more. */
export function watchPopulation(
  id: PopulationId,
  session: Watched,
  workers: number
): void {
  let elapsed = 0

  const evolve = session.evolve.bind(session)
  session.evolve = (limits) => {
    elapsed = 0
    return evolve(limits)
  }

  const { onGeneration } = session
  session.onGeneration = async (report: GenerationReport) => {
    await onGeneration?.(report)
    const { number, champion, species, elapsedMs } = report
    const ms = Math.round(elapsedMs - elapsed)
    elapsed = elapsedMs

    const best = Math.round(champion.fitness)
    const pilot = { ...describeId(id), generation: number, best }
    if (number <= ALL_UNTIL || number % EVERY === 0) {
      const { links } = champion.genome.factoryOptions as {
        links?: unknown[]
      }
      const average = averageOf(session)
      record(generationDone, {
        ...pilot,
        ...(average !== undefined && { average }),
        species,
        links: links?.length ?? 0,
        ms,
        workers,
      })
    }
    if (number % CHAMPION_EVERY === 0) record(championKept, pilot, champion)
  }
}
