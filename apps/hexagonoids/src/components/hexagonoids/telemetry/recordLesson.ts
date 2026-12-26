import { lessonDone, trialDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import type { LessonReport } from '../training/learnOnDeath'

/** What a population of the arena learns, and whether it lives for one game only. */
export function describePopulation(name: string) {
  const goal = name.replace(/^fresh:/, '')
  return { goal, fresh: goal !== name }
}

/** Records what a population did while its ships were away. */
export function recordLesson(
  name: string,
  { owed, generations, milliseconds }: LessonReport
): void {
  const ms = Math.round(milliseconds)
  record(lessonDone, { ...describePopulation(name), owed, generations, ms })
}

/** Records what the champion of a generation made in games that had no part in its training. */
export function recordTrial(
  name: string,
  generation: number,
  average: number
): void {
  const points = Math.round(average)
  record(trialDone, { ...describePopulation(name), generation, points })
}
