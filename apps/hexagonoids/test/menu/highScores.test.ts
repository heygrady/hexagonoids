import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  createHighScores,
  describeGame,
  HIGH_SCORES_KEY,
  HIGH_SCORES_LENGTH,
  type HighScore,
} from '../../src/components/hexagonoids/menu/highScores'
import { blockStorage, stubStorage } from '../helpers/storage'

let saved = new Map<string, string>()
const open = () => createHighScores(() => new Date(2026, 11, 5))
const save = (alone: unknown, lastInitials: unknown = null) =>
  saved.set(HIGH_SCORES_KEY, JSON.stringify({ alone, lastInitials }))
const row = (initials: string, score: number): HighScore => ({
  initials,
  score,
  date: '2026-12-01',
})
const summary = (scores: readonly HighScore[]) =>
  scores.map(({ initials, score }) => `${initials} ${score}`)

beforeEach(() => {
  saved = stubStorage()
})
afterEach(() => vi.unstubAllGlobals())

it.each([
  [null, 'Score 9350'],
  [0, 'Score 9350, new best'],
  [1, 'Score 9350, 2nd best'],
  [2, 'Score 9350, 3rd best'],
  [9, 'Score 9350, 10th best'],
])('describes a game with row %j as %j', (row, words) => {
  expect(describeGame({ score: 9350, row })).toBe(words)
})

describe('the list', () => {
  it('goes from the best score down, and is there next time', () => {
    const highScores = open()
    expect(highScores.add('alone', { initials: 'AAA', score: 500 })).toBe(0)
    expect(highScores.add('alone', { initials: 'BBB', score: 900 })).toBe(0)
    expect(highScores.add('alone', { initials: 'CCC', score: 700 })).toBe(1)

    expect(summary(open().list('alone'))).toEqual([
      'BBB 900',
      'CCC 700',
      'AAA 500',
    ])
    expect(open().list('alone')[0]?.date).toBe('2026-12-05')
    expect(open().lastInitials()).toBe('CCC')
  })

  it('puts an equal score below the older one', () => {
    const highScores = open()
    highScores.add('alone', { initials: 'OLD', score: 500 })
    expect(highScores.add('alone', { initials: 'NEW', score: 500 })).toBe(1)
    expect(summary(highScores.list('alone'))).toEqual(['OLD 500', 'NEW 500'])
  })

  it('keeps the best ten', () => {
    save(Array.from({ length: 10 }, (_, i) => row('OLD', 1000 - i * 100)))
    const highScores = open()

    // 100 is the lowest score on the list.
    expect(highScores.rowOf('alone', 100)).toBeNull()
    expect(highScores.add('alone', { initials: 'NEW', score: 100 })).toBeNull()
    expect(highScores.rowOf('alone', 150)).toBe(9)
    expect(highScores.add('alone', { initials: 'NEW', score: 150 })).toBe(9)
    expect(highScores.list('alone')).toHaveLength(HIGH_SCORES_LENGTH)
    expect(highScores.list('alone').at(-1)).toMatchObject({ initials: 'NEW' })
  })

  it('knows the world of a score, if it has one', () => {
    const highScores = open()
    highScores.add('arena', { initials: 'ONE', score: 1, world: 'pale' })
    highScores.add('campaign', { initials: 'ALL', score: 2 })
    expect(open().list('arena')[0]?.world).toBe('pale')
    expect(open().list('campaign')[0]).not.toHaveProperty('world')
    // Nobody loses a score because of a world that is not there any more.
    save([{ ...row('OLD', 500), world: 'earth' }, row('OLD', 400)])
    expect(open().list('alone')).toEqual([row('OLD', 500), row('OLD', 400)])
  })

  it('has no place for zero', () => {
    expect(open().rowOf('alone', 0)).toBeNull()
  })

  it('is another one for games with opponents', () => {
    save([row('OLD', 500)], 'OLD')
    const highScores = open()
    expect(highScores.list('arena')).toEqual([])
    expect(highScores.add('arena', { initials: 'NEW', score: 300 })).toBe(0)

    expect(summary(open().list('arena'))).toEqual(['NEW 300'])
    expect(summary(open().list('alone'))).toEqual(['OLD 500'])
    expect(open().lastInitials()).toBe('NEW')
  })

  it('stays under two kilobytes in storage, with both lists', () => {
    const highScores = open()
    for (let i = 0; i < 50; i++) {
      highScores.add('alone', {
        initials: 'WWW',
        score: Number.MAX_SAFE_INTEGER - i,
      })
      highScores.add('arena', {
        initials: 'WWW',
        score: Number.MAX_SAFE_INTEGER - i,
      })
    }
    expect([...saved.keys()]).toEqual([HIGH_SCORES_KEY])
    expect(saved.get(HIGH_SCORES_KEY)?.length).toBeLessThan(2000)
  })

  it('keeps a score that another tab added', () => {
    const [here, there] = [open(), open()]
    here.add('alone', { initials: 'AAA', score: 100 })
    there.add('alone', { initials: 'BBB', score: 200 })
    here.add('alone', { initials: 'CCC', score: 300 })
    expect(summary(here.list('alone'))).toEqual([
      'CCC 300',
      'BBB 200',
      'AAA 100',
    ])
  })
})

describe('damaged storage', () => {
  it.each(['', '{', 'null', '7', '[]', '{"alone":"many"}'])(
    'reads %j as an empty list, and still saves',
    (text) => {
      saved.set(HIGH_SCORES_KEY, text)
      const highScores = open()
      expect(highScores.list('alone')).toEqual([])
      expect(highScores.lastInitials()).toBeNull()
      expect(highScores.add('alone', { initials: 'AAA', score: 100 })).toBe(0)
      expect(summary(open().list('alone'))).toEqual(['AAA 100'])
    }
  )

  it('knows nothing of a list with another name', () => {
    // This was the list of a game that is gone.
    const scores = [row('OLD', 900)]
    const text = JSON.stringify({ scores, arena: scores, lastInitials: 'OLD' })
    saved.set(HIGH_SCORES_KEY, text)
    expect(open().list('alone')).toEqual([])
    expect(summary(open().list('arena'))).toEqual(['OLD 900'])
    expect(open().lastInitials()).toBe('OLD')
  })

  it('keeps the rows that are still good, in order', () => {
    save(
      [
        row('LOW', 100),
        null,
        row('no', 900),
        { ...row('TXT', 1), score: '800' },
        row('NEG', -5),
        { initials: 'DAY', score: 700, date: 'yesterday' },
        row('TOP', 600),
      ],
      '<b>'
    )
    expect(summary(open().list('alone'))).toEqual(['TOP 600', 'LOW 100'])
    expect(open().lastInitials()).toBeNull()
  })
})

describe('blocked storage', () => {
  it('keeps the list for this visit', () => {
    blockStorage()
    const highScores = open()
    expect(highScores.list('alone')).toEqual([])
    expect(highScores.add('alone', { initials: 'AAA', score: 100 })).toBe(0)
    expect(highScores.add('alone', { initials: 'BBB', score: 200 })).toBe(0)
    expect(summary(highScores.list('alone'))).toEqual(['BBB 200', 'AAA 100'])
  })

  it('keeps the list for this visit when storage is full', () => {
    save([row('OLD', 100)])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: () => {
        throw new DOMException('Full', 'QuotaExceededError')
      },
    })
    const highScores = open()
    highScores.add('alone', { initials: 'NEW', score: 200 })
    expect(summary(highScores.list('alone'))).toEqual(['NEW 200', 'OLD 100'])
  })
})
