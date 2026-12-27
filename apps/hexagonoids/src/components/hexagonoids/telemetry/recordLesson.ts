import { lessonDone, trialDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import type { LessonReport } from '../training/learnOnDeath'
import { goalOf, type PopulationId } from '../training/populations'
import type { PilotsName } from '../training/startPopulations'
import { isColony } from '../worlds/colonies'

/** What a population learns, and which world it is from. Those of Earth have only their goal. */
export const describeId = (id: PopulationId) => ({
  goal: goalOf(id),
  ...(isColony(id) && { from: id }),
})

/** The same, and whether it lives for one game only. */
export function describePopulation(name: PilotsName) {
  const id = name.replace(/^fresh:/, '') as PopulationId
  return { ...describeId(id), fresh: id !== name }
}

/** Records what a population did while its ships were away. */
export function recordLesson(
  name: PilotsName,
  { owed, generations, milliseconds }: LessonReport
): void {
  const ms = Math.round(milliseconds)
  record(lessonDone, { ...describePopulation(name), owed, generations, ms })
}

/** Records what the champion of a generation made in games that had no part in its training. */
export function recordTrial(
  name: PilotsName,
  generation: number,
  average: number
): void {
  const points = Math.round(average)
  record(trialDone, { ...describePopulation(name), generation, points })
}
