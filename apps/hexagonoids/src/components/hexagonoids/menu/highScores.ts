import { isWorldId, type WorldId } from '@heygrady/hexagonoids-engine'

import { isRecord, readStored, writeStored } from '../utils/storage'
import { isInitials } from './initials'
import type { LastGame } from './screenState'

export const HIGH_SCORES_KEY = 'hexagonoids:high-scores'
export const HIGH_SCORES_LENGTH = 10

export interface HighScore {
  initials: string
  score: number
  /** The player's own day, as `YYYY-MM-DD`. */
  date: string
  /** Where the arena was. A campaign goes over all worlds. The first scores do not say, and they were made on Home. */
  world?: WorldId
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
  return (
    value
      .filter(isHighScore)
      // A world that makes no sense is no reason to lose the score.
      .map(({ world, ...row }) => (isWorldId(world) ? { ...row, world } : row))
      .toSorted((a, b) => b.score - a.score)
      .slice(0, HIGH_SCORES_LENGTH)
  )
}

export function formatDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** The lists: for a player who is alone in the arena, for one with opponents, and for whole campaigns. They have the same names in storage. */
export type ScoreList = 'alone' | 'arena' | 'campaign'

export interface HighScores {
  list: (name: ScoreList) => readonly HighScore[]
  lastInitials: () => string | null
  /** The row that a score would get, or null when it is not good enough. */
  rowOf: (name: ScoreList, score: number) => number | null
  /** Returns the row of the new score, or null when it is not on the list. */
  add: (
    name: ScoreList,
    row: Pick<HighScore, 'initials' | 'score' | 'world'>
  ) => number | null
}

/** The best scores, kept in the browser. When storage is blocked, the lists last for this visit. */
export function createHighScores(today = () => new Date()): HighScores {
  let lists: Record<ScoreList, HighScore[]> = {
    alone: [],
    arena: [],
    campaign: [],
  }
  let lastInitials: string | null = null
  let canSave = true

  // Read every time: another tab may have added a score.
  const load = () => {
    if (!canSave) return
    const saved = readStored(HIGH_SCORES_KEY)
    if (!isRecord(saved)) return
    lists = {
      alone: toList(saved.alone),
      arena: toList(saved.arena),
      campaign: toList(saved.campaign),
    }
    lastInitials = isInitials(saved.lastInitials) ? saved.lastInitials : null
  }

  return {
    list: (name) => {
      load()
      return lists[name]
    },
    lastInitials: () => {
      load()
      return lastInitials
    },
    rowOf: (name, score) => {
      load()
      return rowFor(lists[name], score)
    },
    add: (name, made) => {
      load()
      const row = rowFor(lists[name], made.score)
      if (row === null) return null
      lists[name] = lists[name]
        .toSpliced(row, 0, { ...made, date: formatDay(today()) })
        .slice(0, HIGH_SCORES_LENGTH)
      lastInitials = made.initials
      canSave = writeStored(HIGH_SCORES_KEY, { lastInitials, ...lists })
      return row
    },
  }
}
