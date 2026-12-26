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

/** Follows the rounds of a game. Call it for each picture, with how far the pilots are by then. */
export function watchNews(): (
  state: Pick<GameState, 'startedAt' | 'endedAt'>,
  progress: Progress | undefined
) => void {
  let startedAt: number | null = null
  let endedAt: number | null = null
  /** How far they were at the end of the last round, or at the start of the game. */
  let before: Progress | undefined

  return (state, progress) => {
    if (state.startedAt !== startedAt) {
      startedAt = state.startedAt
      atStart = progress
      before = progress
    }
    if (state.endedAt === endedAt) return
    endedAt = state.endedAt
    if (endedAt === null) return
    setRoundNews(describeGrowth(before, progress))
    before = progress
  }
}
