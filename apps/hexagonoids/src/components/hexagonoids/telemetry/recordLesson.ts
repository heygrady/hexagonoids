import { lessonDone, trialDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import type { LessonReport } from '../training/learnOnDeath'
import { goalOf, type PopulationId } from '../training/populations'
import { isColony } from '../worlds/colonies'

/** What a population learns, and which world it is from. Those of Home have only their goal. */
export const describeId = (id: PopulationId) => ({
  goal: goalOf(id),
  ...(isColony(id) && { from: id }),
})

/** Records what a population did while its ships were away. */
export function recordLesson(
  id: PopulationId,
  { owed, generations, milliseconds }: LessonReport
): void {
  const ms = Math.round(milliseconds)
  record(lessonDone, { ...describeId(id), owed, generations, ms })
}

/** Records what the champion of a generation made in games that had no part in its training. */
export function recordTrial(
  id: PopulationId,
  generation: number,
  average: number
): void {
  const points = Math.round(average)
  record(trialDone, { ...describeId(id), generation, points })
}
