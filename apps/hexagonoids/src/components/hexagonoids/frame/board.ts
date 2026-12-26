/**
 * The points of the opponents in the arena, at the right of the player's score. After a round the board opens up into the
 * result of all, and then it folds up again. See `arena/roundFlow.ts` for when.
 */

import { ARENA_ROUNDS, type GameState } from '@heygrady/hexagonoids-engine'

import { roundStage } from '../arena/roundFlow'
import { scoreLines } from '../arena/scoreLines'
import { CAPITAL, FONT_SIZE } from '../hud/glyphs'
import { HALF_SCREEN, SCORE_SIZE } from './hud'
import type { Pen } from './lines'
import { SCORE } from './score'

/** As far from the right as the player's score is from the left, and as high. */
const RIGHT = SCORE.x
const TOP = -SCORE.z + (SCORE_SIZE * CAPITAL) / FONT_SIZE
/** The corner below it belongs to the progress of the pilots. */
const BOTTOM = -0.45

/** One percent of the height of the screen. */
const PERCENT = (2 * HALF_SCREEN) / 100

/** The height of the digits, and on a phone at least so many pixels. */
const SIZE = 2.2 * PERCENT
const SMALLEST = 8
const SMALLEST_NEWS = 6
/** In the result they are larger, below a title and above the news. */
const OPEN_SIZE = 3.4 * PERCENT
const TITLE_SIZE = 4.5 * PERCENT
const TITLE_ROOM = 9 * PERCENT
const NEWS_SIZE = 2.2 * PERCENT
const NEWS_GAP = PERCENT

/** These go by the height of the digits: from one line to the next, how wide a line is, and the ship in it. */
const PITCH = 1.6
const WIDTH = 7.5
const SHIP = { size: 1.15, half: 0.6 }

const OPACITY = 1
/** While a ship is away. */
const AWAY = 0.75
/** The player's line has thicker lines than the others. */
const BOLD = 1.6

/** How long the lines take to their new places, and new ones to appear, in milliseconds. */
const GLIDE_MS = 600
const APPEAR_MS = 400

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

/** How far something is that starts quickly and stops softly: `ease` of CSS, as for all that moves on the page. */
function ease(share: number): number {
  if (share >= 1) return 1
  let [low, high] = [0, 1]
  for (let i = 0; i < 20; i++) {
    const s = (low + high) / 2
    if (0.75 * s * (1 - s) + s ** 3 < share) low = s
    else high = s
  }
  return 0.3 * low * (1 - low) ** 2 + 3 * low ** 2 * (1 - low) + low ** 3
}

/** How far something is that takes so long. */
const after = (since: number, duration: number) => ease(since / duration)

export type Board = ReturnType<typeof createBoard>

export function createBoard() {
  let isOpen = false
  /** How long ago it began to open or to fold up, and how far it was open then, from 0 to 1. */
  let since = Number.POSITIVE_INFINITY
  let from = 0
  let open = 0
  /** How many lines are above each player's in the result. */
  const ranks = new Map<string, number>()

  const clear = () => {
    isOpen = false
    since = Number.POSITIVE_INFINITY
    from = 0
    open = 0
    ranks.clear()
  }

  return {
    /** What the pilots have learned in the last round. */
    news: undefined as string | undefined,
    /** Whether the lines glide to their places. Not for people who want less motion. */
    glides: true,
    /** The menu of a pause lies over the result, so the board folds up for so long. */
    isCovered: false,
    /** Forget it, for another game. */
    clear,
    /** Draw it, so many milliseconds after the last picture. `height` is that of the screen in pixels. */
    fill(
      pen: Pen,
      state: GameState,
      height: number,
      milliseconds: number
    ): void {
      const { glides, isCovered, news } = this
      const isResult = roundStage(state) === 'board' && !isCovered
      const lines = scoreLines(state, isResult)
      if (isResult !== isOpen) {
        isOpen = isResult
        // In a pause no time passes, so nothing can glide.
        since = glides && !isCovered ? 0 : Number.POSITIVE_INFINITY
        from = open
      } else since += milliseconds
      open = mix(from, isOpen ? 1 : 0, after(since, GLIDE_MS))
      if (isOpen) for (const { id, place } of lines) ranks.set(id, place)

      const pixel = (2 * HALF_SCREEN) / height
      const smallest = SMALLEST * pixel
      const newsSize = Math.max(NEWS_SIZE, SMALLEST_NEWS * pixel)
      const room = TOP - TITLE_ROOM - NEWS_GAP - newsSize - BOTTOM
      const size = mix(
        Math.max(SIZE, smallest),
        Math.min(Math.max(OPEN_SIZE, smallest), room / (lines.length * PITCH)),
        open
      )
      const top = TOP - TITLE_ROOM * open
      const appeared = after(since, APPEAR_MS)

      for (const [i, { id, isAway, look, score }] of lines.entries()) {
        const isPlayer = look === 'player'
        const rank = ranks.get(id) ?? i
        const above = isPlayer ? rank : mix(i, rank, open)
        const bottom = top - size - above * size * PITCH
        const style = {
          size,
          opacity: isPlayer
            ? appeared
            : mix(isAway ? AWAY : OPACITY, OPACITY, open),
          bold: isPlayer ? BOLD : 1,
        }
        pen.words(String(score), RIGHT, bottom, { ...style, tabular: true })
        const x = RIGHT - (WIDTH - SHIP.half) * size
        const ship = { ...style, size: size * SHIP.size }
        pen.ship(look, x, bottom + size / 2, ship)
      }
      if (!isOpen) return

      const title = `Round ${state.rounds.length} of ${ARENA_ROUNDS}`
      const opacity = appeared
      pen.words(title, RIGHT, TOP - TITLE_SIZE, { size: TITLE_SIZE, opacity })
      if (news === undefined) return
      const end = top - lines.length * size * PITCH
      const below = end - NEWS_GAP - newsSize
      pen.words(news, RIGHT, below, { size: newsSize, opacity })
    },
  }
}
