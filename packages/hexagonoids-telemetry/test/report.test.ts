import type { EventType } from '@heygrady/telemetry'
import type { StoredEvent, StoredSession } from '@heygrady/telemetry/node'
import { expect, it } from 'vite-plus/test'

import {
  type FieldsOf,
  framesDrawn,
  gameStarted,
  generationDone,
  lessonDone,
  roundDone,
  shipLost,
  trialDone,
  campaignGameDone,
  turnDone,
  worldSeen,
} from '../src/index.js'
import { list, report } from '../src/report.js'

const START = new Date('2026-12-26T14:03:00').getTime()

/** A session with an event for each second. */
function session(...events: Array<Omit<StoredEvent, 'at'>>): StoredSession {
  return {
    session: 'one',
    name: '2026-12-26T14-03-00-000-abcdef',
    facts: {
      'vcs.ref.head.revision': 'abc1234',
      'deployment.environment.name': 'build',
      'browser.cores': 8,
      'browser.window': '1280x720',
    },
    bytes: 12_345,
    events: events.map((event, i) => ({ ...event, at: START + i * 1000 })),
  }
}
const event = <Fields extends object>(
  { name }: EventType<Fields>,
  fields: Fields
) => ({ name, fields: { ...fields } })

const lost = (fields: Partial<FieldsOf<typeof shipLost>>) =>
  event(shipLost, {
    version: 2,
    who: 'opponent-1',
    goal: 'hunter',
    generation: 1,
    cause: 'rock',
    seconds: 10,
    points: 100,
    shots: 4,
    rocksHit: 1,
    shipsHit: 0,
    speed: 0.5,
    ...fields,
  })
const generation = (number: number) =>
  event(generationDone, {
    goal: 'hunter',
    generation: number,
    best: 1,
    species: 5,
    links: 100 + number,
    ms: 100,
    workers: 6,
  })
const trial = (points: number) =>
  event(trialDone, { goal: 'hunter', generation: 1, points })
const world = { version: 2 as const, seconds: 10, zoom: 1 }
const frames = { pictures: 600, median: 16.7, slowest: 20, dropped: 0 }

/** The cells of the line that begins with a word. */
const cells = (page: string, start: string) => {
  const line = page.split('\n').find((each) => each.trim().startsWith(start))
  return line?.trim().split(/\s{2,}/)
}

const page = report(
  session(
    event(gameStarted, { game: 'arena', opponents: 8, rocks: 'high' }),
    ...Array.from({ length: 10 }, (_, i) => generation(i + 1)),
    ...[100, 200, 300, 400, 500, 0, 900, 1000, 1100, 1200, 1300].map((points) =>
      trial(points)
    ),
    event(lessonDone, {
      goal: 'hunter',
      owed: 1,
      generations: 9,
      ms: 3600,
    }),
    event(lessonDone, {
      goal: 'hunter',
      owed: 3,
      generations: 1,
      ms: 400,
    }),
    lost({ seen: 0.5, seenLast: true, cause: 'shot', by: 'me' }),
    lost({ seen: 0, seenLast: false, seconds: 30, points: 300 }),
    event(shipLost, {
      version: 2,
      who: 'me',
      cause: 'shot',
      by: 'opponent-1',
      seconds: 60,
      points: 2000,
      shots: 50,
      rocksHit: 20,
      shipsHit: 5,
    }),
    event(worldSeen, {
      ...world,
      rocks: 5,
      fewest: 0,
      most: 9,
      ships: 1,
      company: 0.5,
      near: { rocks: 2, ships: 0.2, company: 0.2 },
    }),
    event(worldSeen, {
      ...world,
      rocks: 7,
      fewest: 2,
      most: 14,
      ships: 0,
      company: 0,
      near: { rocks: 3, ships: 0, company: 0 },
    }),
    event(framesDrawn, { ...frames, ships: 9, memory: 50 }),
    event(framesDrawn, {
      ...frames,
      slowest: 80,
      dropped: 12,
      ships: 9,
      memory: 70,
    }),
    event(roundDone, {
      number: 1,
      seconds: 200,
      points: { me: 2000, 'opponent-1': 400, 'opponent-2': 900 },
    }),
    { name: 'exception', fields: { 'exception.message': 'It broke' } }
  )
)

it('says which session it was', () => {
  expect(page).toMatch(
    /^2026-12-26 14:03, 1 minute\nCommit abc1234 \(build\), 8 cores, window 1280x720\n/
  )
})

it('compares the first trials of the pilots with the last ones', () => {
  expect(cells(page, 'hunter')).toEqual([
    'hunter',
    '1 to 10',
    '11',
    '300',
    '1,100',
    '110',
    '5',
    '2',
    '5',
    '400',
  ])
  expect(page).toContain('The computer was behind after 1 of 2 lessons.')
})

it('compares no trial with itself', () => {
  const learningOf = (...points: number[]) =>
    cells(
      report(session(generation(1), ...points.map((each) => trial(each)))),
      'hunter'
    )?.slice(2, 5)
  expect(learningOf()).toEqual(['0', '-', '-'])
  expect(learningOf(100)).toEqual(['1', '-', '-'])
  expect(learningOf(100, 700, 300)).toEqual(['3', '100', '300'])
})

it('says what everybody dies of', () => {
  expect(cells(page, 'the player')).toEqual([
    'the player',
    '1',
    '0%',
    '100%',
    '0%',
    '60 s',
    '2,000',
    '50',
    '50%',
    '0',
  ])
  const [, losses = ''] = page.split('What do they die of?')
  expect(cells(losses, 'hunter')).toEqual([
    'hunter',
    '2',
    '50%',
    '50%',
    '0%',
    '30 s',
    '200',
    '4',
    '25%',
    '0.5',
  ])
})

it('keeps the populations of the worlds apart', () => {
  const rust = { goal: 'hunter', from: 'rust', generation: 7 }
  const worlds = report(
    session(
      generation(1),
      event(trialDone, { ...rust, points: 900 }),
      event(generationDone, {
        ...rust,
        best: 1,
        species: 1,
        links: 500,
        ms: 100,
        workers: 6,
      }),
      lost({}),
      lost({ from: 'rust' })
    )
  )
  expect(cells(worlds, 'hunter')?.slice(0, 3)).toEqual([
    'hunter',
    '1 to 1',
    '0',
  ])
  expect(cells(worlds, 'rust')?.slice(0, 3)).toEqual([
    'rust (hunter)',
    '7 to 7',
    '1',
  ])
  const [, losses = ''] = worlds.split('What do they die of?')
  expect(cells(losses, 'rust')?.slice(0, 2)).toEqual(['rust (hunter)', '1'])
})

it('says how good the envoys are, the best world first', () => {
  expect(page).toContain('No envoy has finished a turn.')
  const turn = (from: string, points: number) =>
    event(turnDone, { from, points })
  const turns = [turn('ultima', 100), turn('rust', 900), turn('rust', 300)]
  const [, league = ''] = report(
    session(...turns, turn('rust', 5000), turn('ultima', 200))
  ).split('How good are the envoys of the worlds?')
  expect(cells(league, 'rust')).toEqual(['rust', '3', '900', '300', '5,000'])
  expect(cells(league, 'ultima')).toEqual(['ultima', '2', '150', '100', '200'])
  expect(league.indexOf('rust')).toBeLessThan(league.indexOf('ultima'))
})

it('says how each world of the campaign went, and by which rule', () => {
  expect(page).toContain('How hard is the campaign?\n  None was played.')
  const game = (tries: number, ...mine: number[]) =>
    event(campaignGameDone, {
      world: 'rust',
      place: 2,
      tries,
      won: tries === 2,
      rocks: 'high',
      opponents: 9,
      rounds: mine.map((points) => ({
        mine: points,
        best: 2000,
        together: 6000,
      })),
    })
  const text = report(
    session(game(1, 7000, 6000, 500), game(2, 9000, 8000, 3000))
  )
  expect(text).toMatch(/rust +2 +1 +lost +high +9 +7,000 : 6,000 \(2,000\)/)
  expect(text).toMatch(/rust +2 +2 +won /)
  expect(text).toContain(
    'more points than all pilots together in 3 of 6 rounds, and more than the best one in 5.'
  )
})

it('says whether the player met them', () => {
  expect(page).toContain(
    'Of 2 lost opponents, the player had seen 1 at some time, and 1 at the end.'
  )
  expect(page).toContain(
    'The player shot or rammed 1. Opponents shot the player 1 time.'
  )
})

it('says how much was on the screen, for each kind of game', () => {
  expect(cells(page, 'arena, 8 opponents, high rocks')).toEqual([
    'arena, 8 opponents, high rocks',
    '0.3',
    '6',
    '14',
    '50%',
    '0.5',
    '25%',
    '2.5',
    '10%',
  ])
})

it('does not mix in what the first version took for seen', () => {
  const { version: _, ...old } = { ...world, rocks: 8, fewest: 2, most: 15 }
  const { fields } = lost({ seen: 0.9, seenLast: true, by: 'me' })
  const { version: __, ...death } = fields
  const first = report(
    session(
      { name: worldSeen.name, fields: { ...old, ships: 2, company: 0.8 } },
      { name: shipLost.name, fields: death }
    )
  )
  expect(first.match(/Not comparable/g)).toHaveLength(2)
  expect(first).not.toContain('had seen')
  expect(first).not.toContain('80%')
  // The rest of it is as good as before.
  expect(first).toContain('The player shot or rammed 1.')
  expect(cells(first, 'hunter')?.[2]).toBe('100%')
})

it('says how smoothly it ran, the rounds and the errors', () => {
  expect(page).toContain('60 pictures a second. 1.0% were left out.')
  expect(page).toContain('The worst was 80 ms, at 14:03 with 9 ships.')
  expect(page).toContain('50 MB at first, 70 at last, 70 at most.')
  expect(page).toContain('200 s: the player 2,000, the best opponent 900')
  expect(page).toMatch(/Errors\n {2}It broke$/)
})

it('compares the pictures with music and without', () => {
  const frames = { pictures: 90, median: 8, slowest: 20, ships: 9 }
  const both = report(
    session(
      event(framesDrawn, { ...frames, dropped: 10, music: true }),
      event(framesDrawn, { ...frames, dropped: 0, music: false })
    )
  )
  expect(both).toContain('With music it was 10%, and without 0%.')
  // Only one of them, or a build that had none.
  expect(page).not.toContain('With music')
})

it('has something to say about a session in which nothing happened', () => {
  const short = report(session(event(gameStarted, { game: 'observe' })))
  expect(short).toContain('No pilots have learned.')
  expect(short).toContain('Nobody has died.')
  expect(short).not.toMatch(/NaN|undefined|Infinity/)
})

it('lists the sessions, the newest first', () => {
  const [head, ...rows] = list([
    session(
      event(gameStarted, {
        game: 'arena',
        world: 'home',
        opponents: 0,
        rocks: 'low',
      })
    ),
    session(
      event(gameStarted, { game: 'arena', world: 'pale', opponents: 3 }),
      lost({})
    ),
  ]).split('\n')
  expect(head).toContain('deaths')
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatch(/^ {2}1 .* 1 .* 12 +arena on pale, 3 opponents$/)
  expect(rows[1]).toMatch(/^ {2}2 .* 0 .* 12 +arena, alone, low rocks$/)
})
