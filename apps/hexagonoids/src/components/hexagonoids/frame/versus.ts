/**
 * What the board shows after a round in a campaign: a line for each round so far with the player's score
 * next to the world's best pilot, and whoever has more stands out.
 */

import type { Round } from '@heygrady/hexagonoids-engine'

import { pointsOfRound } from '../campaign/roundPoints'
import type { Pen } from './lines'

/** These go by the height of the digits: from line to line, the numbers of the player from the right, and where a line begins. */
const PITCH = 1.7
const MINE = 7.5
const WIDTH = 19.5

const BOLD = 1.8
/** The lower number of a round. */
const LESS = 0.6

/** How many lines there are for so many rounds, with the names above them. */
export const versusHeight = (rounds: number, size: number): number =>
  (rounds + 1) * PITCH * size

export function drawVersus(
  pen: Pen,
  rounds: readonly Round[],
  /** Of the world. */
  name: string,
  {
    right,
    top,
    size,
    opacity,
  }: Record<'right' | 'top' | 'size' | 'opacity', number>
): void {
  const bottomOf = (line: number) => top - size - line * PITCH * size
  const mineAt = right - MINE * size
  pen.words('You', mineAt, bottomOf(0), { size, opacity })
  pen.words(name, right, bottomOf(0), { size, opacity })
  for (const [i, round] of rounds.entries()) {
    const { mine, theirs, isWon } = pointsOfRound(round)
    const bottom = bottomOf(i + 1)
    const styleOf = (isMore: boolean) => ({
      size,
      opacity: isMore ? opacity : opacity * LESS,
      bold: isMore ? BOLD : 1,
      tabular: true,
    })
    pen.wordsFrom(`Round ${i + 1}`, right - WIDTH * size, bottom, {
      size,
      opacity,
    })
    pen.words(String(mine), mineAt, bottom, styleOf(isWon))
    pen.words(String(theirs), right, bottom, styleOf(!isWon))
  }
}
