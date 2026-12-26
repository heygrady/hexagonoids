import { isRecord, readStored, writeStored } from '../utils/storage'
import { isInitials } from './initials'
import type { GameType, LastGame, ScoredGame } from './screenState'

export const HIGH_SCORES_KEY = 'hexagonoids:high-scores'
export const HIGH_SCORES_LENGTH = 10

export interface HighScore {
  initials: string
  score: number
  /** The player's own day, as `YYYY-MM-DD`. */
  date: string
}

/**
 * The row a score gets, counted from zero, or null when it is not good enough.
 * Of two equal scores, the older one stays on top. Zero never counts.
 */
export function rowFor(
  scores: readonly HighScore[],
  score: number
): number | null {
  if (score <= 0) return null
  const better = scores.filter((other) => other.score >= score).length
  return better < HIGH_SCORES_LENGTH ? better : null
}

/** A row of the list in words, such as `New best` or `2nd best`. */
export const describePlace = (row: number): string =>
  `${['New', '2nd', '3rd'][row] ?? `${row + 1}th`} best`

/** A finished game in a few words, such as `Score 9350, 2nd best`. */
export function describeGame({ score, row }: LastGame): string {
  if (row === null) return `Score ${score}`
  return `Score ${score}, ${describePlace(row).toLowerCase()}`
}

function isHighScore(value: unknown): value is HighScore {
  return (
    isRecord(value) &&
    isInitials(value.initials) &&
    typeof value.score === 'number' &&
    Number.isSafeInteger(value.score) &&
    value.score > 0 &&
    typeof value.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.date)
  )
}

/** Keeps the good rows of a damaged list. */
function toList(value: unknown): HighScore[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(isHighScore)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, HIGH_SCORES_LENGTH)
}

export function formatDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** The name of each list in storage. */
const LISTS = { play: 'scores', arena: 'arena' } as const

const isScored = (game: GameType): game is ScoredGame =>
  Object.hasOwn(LISTS, game)

export interface HighScores {
  list: (game: ScoredGame) => readonly HighScore[]
  lastInitials: () => string | null
  /** The row that a score would get, or null when it is not good enough. */
  rowOf: (game: GameType, score: number) => number | null
  /** Returns the row of the new score, or null when it is not on the list. */
  add: (game: GameType, initials: string, score: number) => number | null
}

/**
 * The best scores of each game, kept in the browser. When storage is blocked, the lists last for this visit.
 */
export function createHighScores(today = () => new Date()): HighScores {
  let lists: Record<ScoredGame, HighScore[]> = { play: [], arena: [] }
  let lastInitials: string | null = null
  let canSave = true

  // Read every time: another tab may have added a score.
  const load = () => {
    if (!canSave) return
    const saved = readStored(HIGH_SCORES_KEY)
    if (!isRecord(saved)) return
    lists = {
      play: toList(saved[LISTS.play]),
      arena: toList(saved[LISTS.arena]),
    }
    lastInitials = isInitials(saved.lastInitials) ? saved.lastInitials : null
  }

  return {
    list: (game) => {
      load()
      return lists[game]
    },
    lastInitials: () => {
      load()
      return lastInitials
    },
    rowOf: (game, score) => {
      if (!isScored(game)) return null
      load()
      return rowFor(lists[game], score)
    },
    add: (game, initials, score) => {
      if (!isScored(game)) return null
      load()
      const row = rowFor(lists[game], score)
      if (row === null) return null
      lists[game] = lists[game]
        .toSpliced(row, 0, { initials, score, date: formatDay(today()) })
        .slice(0, HIGH_SCORES_LENGTH)
      lastInitials = initials
      canSave = writeStored(HIGH_SCORES_KEY, {
        lastInitials,
        [LISTS.play]: lists.play,
        [LISTS.arena]: lists.arena,
      })
      return row
    },
  }
}
