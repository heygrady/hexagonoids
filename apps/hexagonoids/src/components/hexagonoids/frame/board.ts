/**
 * The points of the opponents in the arena, at the right of the player's score. Without opponents, those of the rounds so far.
 * After a round the board opens up into the result of all, and then it folds up again. See `arena/roundFlow.ts` for when.
 */

import {
  ARENA_ROUNDS,
  type GameState,
  WORLDS,
} from '@heygrady/hexagonoids-engine'

import { roundStage } from '../arena/roundFlow'
import { scoreLines } from '../arena/scoreLines'
import { pointsNow } from '../campaign/roundPoints'
import type { HudNotes } from './drawHud'
import { HALF_SCREEN } from './hud'
import type { Pen } from './lines'
import { after, APPEAR_MS, GLIDE_MS } from './motion'
import { SCORE } from './score'
import { drawVersus, versusHeight } from './versus'

/** As far from the right as the player's score is from the left, and as high. */
const RIGHT = -SCORE.left
const TOP = SCORE.bottom + SCORE.size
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
/** How wide a line is that has words before the points. */
const WIDTH_OF_WORDS = 12
/** In the result, the name of its world stands between the ship and the points of an envoy, and the player's line says so. */
const WIDTH_WITH_NAME = 14
const NAME = { size: 0.75, left: 1.7 }

const OPACITY = 1
/** While a ship is away. */
const AWAY = 0.75
/** The player's line in a result has thicker lines than the others. */
const BOLD = 1.6
/** What all pilots together have made in this round has so much room above it, in the height of the digits. */
const SUM_GAP = 0.4

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

export interface BoardPicture extends Omit<HudNotes, 'corner'> {
  /** How high the screen is, in pixels. */
  height: number
  /** How long ago the last picture was. */
  milliseconds: number
}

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
    /** Forget it, for another game. */
    clear,
    fill(pen: Pen, state: GameState, picture: BoardPicture): void {
      const { glides, height, isAway, isCovered, milliseconds, news } = picture
      const { isCampaign } = picture
      const isDue = roundStage(state) === 'board'
      const isResult = isDue && !isCovered && !isAway
      const lines = scoreLines(state, isResult && !isCampaign)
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
      // In a campaign the list does not open. It fades, and something else comes in its place.
      const grown = isCampaign ? 0 : open
      const left = isCampaign ? 1 - open : 1
      const size = mix(
        Math.max(SIZE, smallest),
        Math.min(Math.max(OPEN_SIZE, smallest), room / (lines.length * PITCH)),
        grown
      )
      const top = TOP - TITLE_ROOM * grown
      const appeared = after(since, APPEAR_MS)

      const hasNames = lines.some(({ from }) => from !== undefined)
      const width = mix(WIDTH, hasNames ? WIDTH_WITH_NAME : WIDTH, grown)

      for (const [i, line] of lines.entries()) {
        const { from, id, isAway, isMain, mark, score } = line
        const rank = ranks.get(id) ?? i
        const above = isMain ? rank : mix(i, rank, open)
        const bottom = top - size - above * size * PITCH
        const style = {
          size,
          opacity: isMain
            ? appeared
            : left * mix(isAway ? AWAY : OPACITY, OPACITY, open),
          bold: isMain ? BOLD : 1,
        }
        pen.words(String(score), RIGHT, bottom, { ...style, tabular: true })
        if ('words' in mark) {
          pen.wordsFrom(
            mark.words,
            RIGHT - WIDTH_OF_WORDS * size,
            bottom,
            style
          )
          continue
        }
        const x = RIGHT - (width - SHIP.half) * size
        const ship = { ...style, size: size * SHIP.size }
        pen.ship(mark.ship, x, bottom + size / 2, ship)
        const label = isMain && hasNames ? 'You' : from
        if (label === undefined || open === 0) continue
        const start = RIGHT - (width - NAME.left) * size
        const middle = bottom + (size * (1 - NAME.size)) / 2
        const name = { ...style, size: size * NAME.size, opacity: open }
        pen.wordsFrom(label, start, middle, name)
      }
      const listed = lines.length * size * PITCH
      if (isCampaign && left > 0 && lines.length > 0) {
        const sum = { size, opacity: left, bold: BOLD, tabular: true }
        const below = top - listed - size * (1 + SUM_GAP)
        const { theirs } = pointsNow(state)
        pen.words(String(theirs), RIGHT, below, sum)
        // It counts this round only, and the list does not. So it has a name, or it would look like a wrong sum.
        const { name } = WORLDS[state.world.id]
        const nameAt = RIGHT - (WIDTH - SHIP.size) * size
        pen.words(name, nameAt, below, { size, opacity: left })
      }
      if (!isOpen) return

      const title = `Round ${state.rounds.length} of ${ARENA_ROUNDS}`
      const opacity = appeared
      pen.words(title, RIGHT, TOP - TITLE_SIZE, { size: TITLE_SIZE, opacity })
      let end = top - listed
      if (isCampaign) {
        const { name } = WORLDS[state.world.id]
        const size = Math.max(OPEN_SIZE, smallest)
        const table = { right: RIGHT, top: TOP - TITLE_ROOM, size, opacity }
        drawVersus(pen, state.rounds, name, table)
        end = table.top - versusHeight(state.rounds.length, size)
      }
      if (news === undefined) return
      const below = end - NEWS_GAP - newsSize
      pen.words(news, RIGHT, below, { size: newsSize, opacity })
    },
  }
}
