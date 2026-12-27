import type { GameState } from '@heygrady/hexagonoids-engine'
import { createSignal } from 'solid-js'

import type { Progress } from '../training/fleet'
import { describeGrowth } from '../training/progressWords'

/** What the pilots have learned in the last round. Undefined if that is nothing. */
const [roundNews, setRoundNews] = createSignal<string>()
export { roundNews }

/** How far they were when the game began. */
let atStart: Progress | undefined

/** What they have learned in the game, if they are so far now. */
export const gameNews = (progress: Progress | undefined): string | undefined =>
  describeGrowth(atStart, progress)

/** Follows the rounds of a game. `progress` tells how far the pilots are by then. Call what this returns for each picture. */
export function watchNews(
  progress: () => Progress | undefined
): (state: Pick<GameState, 'startedAt' | 'endedAt'>) => void {
  let startedAt: number | null = null
  let endedAt: number | null = null
  /** How far they were at the end of the last round, or at the start of the game. */
  let before: Progress | undefined

  return (state) => {
    if (state.startedAt !== startedAt) {
      startedAt = state.startedAt
      atStart = progress()
      before = atStart
    }
    if (state.endedAt === endedAt) return
    endedAt = state.endedAt
    if (endedAt === null) return
    const now = progress()
    setRoundNews(describeGrowth(before, now))
    before = now
  }
}
