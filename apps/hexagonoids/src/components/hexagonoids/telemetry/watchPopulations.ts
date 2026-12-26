import {
  championKept,
  generationDone,
  lessonDone,
} from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'
import type { EvolutionSession } from '@neat-evolution/evolution-session'

import type { GenerationReport } from '../training/startPopulations'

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

/** Records what the populations of the arena learn. Call this when nothing else will change them any more. */
export function watchPopulations(
  sessions: ReadonlyArray<readonly [name: string, session: Watched]>,
  workers: number
): void {
  for (const [name, session] of sessions) {
    const fresh = name.startsWith('fresh:')
    const goal = fresh ? name.slice('fresh:'.length) : name
    let generations = 0
    let elapsed = 0
    let trial: { trial?: number } = {}

    const evolve = session.evolve.bind(session)
    session.evolve = async (limits) => {
      generations = 0
      elapsed = 0
      const start = performance.now()
      try {
        return await evolve(limits)
      } finally {
        const ms = Math.round(performance.now() - start)
        record(lessonDone, { goal, fresh, generations, ms, ...trial })
      }
    }

    const { onGeneration } = session
    session.onGeneration = async (report: GenerationReport) => {
      await onGeneration?.(report)
      const { number, champion, species, elapsedMs, averages } = report
      const ms = Math.round(elapsedMs - elapsed)
      elapsed = elapsedMs
      generations++
      if (averages?.[0] !== undefined) {
        trial = { trial: Math.round(averages[0]) }
      }

      const best = Math.round(champion.fitness)
      const pilot = { goal, fresh, generation: number, best }
      if (number <= ALL_UNTIL || number % EVERY === 0) {
        const { links } = champion.genome.factoryOptions as {
          links?: unknown[]
        }
        const average = averageOf(session)
        record(generationDone, {
          ...pilot,
          ...(average !== undefined && { average }),
          ...trial,
          species,
          links: links?.length ?? 0,
          ms,
          workers,
        })
      }
      if (number % CHAMPION_EVERY === 0) record(championKept, pilot, champion)
    }
  }
}
