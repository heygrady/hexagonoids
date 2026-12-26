import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it } from 'vite-plus/test'

import { openStore, readSessions, STORE_LIMITS } from '../../src/node/index.js'
import { logs } from '../logs.js'

const DAY = 86_400_000
const MINUTE = 60_000

let folder: string
let time: number
const open = (limits = {}) =>
  openStore(folder, { limits: { ...STORE_LIMITS, ...limits }, now: () => time })
const line = (session: string, text: string) =>
  `${JSON.stringify(logs(session, [[time++, text]]))}\n`
const files = () => readdirSync(folder).toSorted()
/** The endings of the files that are there. */
const endings = () => files().map((file) => file.replace(/^[^.]+/, ''))
/** Makes all files older. */
const age = (milliseconds: number) => {
  for (const file of files()) {
    const seconds = (Date.now() - milliseconds) / 1000
    utimesSync(join(folder, file), seconds, seconds)
  }
}
const texts = () =>
  readSessions(folder).map(({ events }) =>
    events.map(({ fields }) => fields['text'])
  )

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'telemetry-'))
  time = Date.now()
})
afterEach(() => rmSync(folder, { recursive: true }))

it('writes a file for each session, and reads it back', () => {
  const store = open()
  store.append('one', line('one', 'a'))
  store.append('two', line('two', 'c'))
  store.append('one', line('one', 'b\n'))
  for (const file of files()) {
    expect(file).toMatch(/^[\dT-]{23}-[0-9a-f]{6}\.jsonl$/)
  }
  expect(texts()).toEqual([['a', 'b\n'], ['c']])
  expect(readSessions(folder)[0]).toMatchObject({
    session: 'one',
    facts: { 'session.id': 'one' },
    events: [{ name: 'test.said', at: expect.any(Number) }, {}],
  })
})

it('makes a folder that git ignores', () => {
  const inner = join(folder, 'a/b')
  const store = openStore(inner)
  store.tidy()
  expect(existsSync(inner)).toBe(false)
  store.append('one', line('one', 'a'))
  expect(readFileSync(join(inner, '.gitignore'), 'utf8')).toBe('*\n')
  expect(readSessions(inner)).toHaveLength(1)
})

it('compresses while it writes, and loses nothing', () => {
  const store = open({ open: 2000 })
  for (let i = 0; i < 43; i++) store.append('one', line('one', String(i)))
  const all = endings()
  expect(all.at(-1)).toBe('.jsonl')
  expect(all.length).toBeGreaterThan(3)
  expect(all.slice(0, 2)).toEqual(['.1.jsonl.gz', '.2.jsonl.gz'])
  expect(texts()).toEqual([Array.from({ length: 43 }, (_, i) => String(i))])
  // This much text, but not this much on the disk.
  const [session] = readSessions(folder)
  expect(session?.bytes).toBeLessThan(43 * line('one', '1').length * 0.8)
})

it('keeps an attachment as it is, next to its session', () => {
  const store = open()
  store.append('one', line('one', 'a'))
  const name = store.attach('one', '{"large":true}')
  const other = store.attach('one', '{}')
  expect(endings()).toEqual(['.1.json', '.2.json', '.jsonl'])
  expect(files()).toEqual(expect.arrayContaining([name, other]))
  const text = readFileSync(join(folder, name ?? ''), 'utf8')
  expect(text).toBe('{"large":true}')
  expect(texts()).toEqual([['a']])
})

it('goes on after the server has started again', () => {
  open().append('one', line('one', 'a'))
  open().append('one', line('one', 'b'))
  expect(files()).toHaveLength(1)

  // This time the page stood still for so long that its file was finished.
  age(11 * MINUTE)
  open().append('one', line('one', 'c'))
  expect(endings()).toEqual(['.1.jsonl.gz', '.jsonl'])
  expect(texts()).toEqual([['a', 'b', 'c']])
})

it('takes no more of a session that is too large', () => {
  const store = open({ session: 2000 })
  for (let i = 0; i < 40; i++) store.append('one', line('one', 'x'))
  expect(store.attach('one', 'x'.repeat(2000))).toBeUndefined()
  const [session] = readSessions(folder)
  expect(session?.bytes).toBeGreaterThan(1500)
  expect(session?.bytes).toBeLessThanOrEqual(2000)
})

it('deletes what is too old, and then the oldest of what is too much', () => {
  writeFileSync(join(folder, 'notes.txt'), 'mine')
  open().append('old', line('old', 'a'))
  open().attach('old', '{}')
  age(15 * DAY)
  open().tidy()
  expect(files()).toEqual(['notes.txt'])

  for (const day of ['1', '2', '3']) {
    time += MINUTE
    open().append(day, line(day, day))
    open().attach(day, 'x'.repeat(5000))
  }
  time = Date.now()
  age(DAY)
  open({ all: 11_000 }).tidy()
  expect(texts()).toEqual([['2'], ['3']])
  expect(files()).toHaveLength(5)
  expect(existsSync(join(folder, 'notes.txt'))).toBe(true)
})

it('does not delete a session that still goes on', () => {
  open().append('one', line('one', 'a'))
  open({ all: 1 }).tidy()
  expect(texts()).toEqual([['a']])
})

it('reads what it can of a damaged folder', () => {
  open().append('one', `${line('one', 'a')}{"resourceLogs":[{"reso`)
  writeFileSync(join(folder, '2026-01-01T00-00-00-000-abcdef.jsonl'), '{')
  writeFileSync(join(folder, '2026-01-01T00-00-01-000-abcdef.1.jsonl.gz'), '?')
  expect(texts()).toEqual([['a']])
  expect(readSessions(join(folder, 'nowhere'))).toEqual([])
})
