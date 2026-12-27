import type { EventType } from '@heygrady/telemetry'
import type { StoredSession } from '@heygrady/telemetry/node'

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
} from './events.js'

type Loss = FieldsOf<typeof shipLost>

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)
const mean = (numbers: number[]) => sum(numbers) / numbers.length
/** The number that this part of them does not reach. */
const quantile = (numbers: number[], part: number) =>
  numbers.toSorted((a, b) => a - b)[Math.floor(part * numbers.length)] ?? 0
/** The middle one, or the mean of the two in the middle. */
const median = (numbers: number[]) => {
  const sorted = numbers.toSorted((a, b) => a - b)
  const half = sorted.length / 2
  const low = sorted[Math.ceil(half) - 1] ?? 0
  return (low + (sorted[Math.floor(half)] ?? low)) / 2
}
const percent = (part: number) =>
  `${(part * 100).toFixed(part > 0 && part < 0.01 ? 1 : 0)}%`
const round = (number: number, digits = 0) =>
  number.toLocaleString('en-US', { maximumFractionDigits: digits })
const count = (number: number, noun: string) =>
  `${round(number)} ${noun}${number === 1 ? '' : 's'}`

/** The local date and time, to the minute. */
const timeOf = (at: number) =>
  new Date(at).toLocaleString('sv-SE').slice(0, 'YYYY-MM-DD HH:MM'.length)

function groupBy<Item>(items: Item[], keyOf: (item: Item) => string) {
  const groups = new Map<string, Item[]>()
  for (const item of items) {
    const key = keyOf(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups]
}

/** Lines up columns. The first one is text, and the others are numbers. */
function table(rows: string[][]): string {
  const widths = (rows[0] ?? []).map((_, column) =>
    Math.max(...rows.map((row) => row[column]?.length ?? 0))
  )
  const lines = rows.map((row) =>
    row
      .map((cell, column) => {
        const width = widths[column] ?? 0
        return column === 0 ? cell.padEnd(width) : cell.padStart(width)
      })
      .join('  ')
  )
  return lines.map((line) => `  ${line.trimEnd()}`).join('\n')
}

const read = <Fields extends object>(
  { events }: StoredSession,
  { name }: EventType<Fields>
) =>
  events
    .filter((event) => event.name === name)
    .map(({ at, fields }) => ({ ...(fields as Fields), at }))

const minutesOf = ({ events }: StoredSession) =>
  ((events.at(-1)?.at ?? 0) - (events[0]?.at ?? 0)) / 60_000

const nameOfGame = ({
  game,
  world = 'home',
  opponents,
  rocks,
}: FieldsOf<typeof gameStarted>) =>
  [
    world === 'home' ? game : `${game} on ${world}`,
    opponents === 0
      ? 'alone'
      : opponents === undefined
        ? undefined
        : `${opponents} opponents`,
    rocks === undefined ? undefined : `${rocks} rocks`,
  ]
    .filter((part) => part !== undefined)
    .join(', ')

/** How a population is called. */
const nameOfPilots = ({ goal, from }: { goal: string; from?: string }) =>
  from === undefined ? goal : `${from} (${goal})`

/** Whether the pilots got better, and how fast. */
function describeLearning(session: StoredSession): string {
  const lessons = new Map(groupBy(read(session, lessonDone), nameOfPilots))
  const trials = new Map(groupBy(read(session, trialDone), nameOfPilots))
  const rows = groupBy(read(session, generationDone), nameOfPilots).map(
    ([goal, generations]) => {
      const points = (trials.get(goal) ?? []).map((trial) => trial.points)
      // The first ones and the last ones never share a trial.
      const few = Math.min(5, Math.floor(points.length / 2))
      const meanOf = (some: number[]) => (few === 0 ? '-' : round(mean(some)))
      const taught = lessons.get(goal) ?? []
      const made = sum(taught.map((lesson) => lesson.generations))
      return [
        goal,
        `${generations[0]?.generation} to ${generations.at(-1)?.generation}`,
        round(points.length),
        meanOf(points.slice(0, few)),
        meanOf(points.slice(-few)),
        round(generations.at(-1)?.links ?? 0),
        round(generations.at(-1)?.species ?? 0),
        round(taught.length),
        taught.length === 0 ? '-' : round(made / taught.length, 1),
        made === 0 ? '-' : round(sum(taught.map(({ ms }) => ms)) / made),
      ]
    }
  )
  if (rows.length === 0) return '  No pilots have learned.'
  // The first builds that recorded lessons did not say what was owed.
  const all = [...lessons.values()]
    .flat()
    .filter(({ owed }) => owed !== undefined)
  const behind = all.filter(({ owed, generations }) => owed > generations)
  const debt =
    behind.length === 0
      ? 'The computer was never behind.'
      : `The computer was behind after ${behind.length} of ${count(all.length, 'lesson')}.`
  const head = [
    'goal',
    'generations',
    'trials',
    'points at first',
    'at last',
    'links',
    'species',
    'lessons',
    'generations each',
    'ms each',
  ]
  return `${table([head, ...rows])}
  Points: what a pilot makes in games that had no part in its training. The mean of the first five trials, and of the last five.
  With fewer than ten, it is each half of them. One trial is off by 350 to 550 points, so a mean of five still is by 150 to 250.${all.length === 0 ? '' : `\n  ${debt}`}`
}

/** What everybody dies of, and what they do before that. */
function describeLosses(losses: Loss[]): string {
  if (losses.length === 0) return '  Nobody has died.'
  const groups = groupBy(losses, ({ who, goal, from }) =>
    who === 'me'
      ? 'the player'
      : goal === undefined
        ? 'rule-based'
        : nameOfPilots({ goal, ...(from !== undefined && { from }) })
  )
  const rows = groups
    .toSorted(([a]) => (a === 'the player' ? -1 : 1))
    .map(([who, some]) => {
      const part = (cause: Loss['cause']) =>
        percent(
          some.filter((loss) => loss.cause === cause).length / some.length
        )
      const total = (field: 'shots' | 'rocksHit' | 'shipsHit' | 'points') =>
        sum(some.map((loss) => loss[field]))
      const shots = total('shots')
      const hits = total('rocksHit') + total('shipsHit')
      return [
        who,
        round(some.length),
        part('rock'),
        part('shot'),
        part('ship'),
        `${round(
          quantile(
            some.map(({ seconds }) => seconds),
            0.5
          ),
          1
        )} s`,
        round(total('points') / some.length),
        round(shots / some.length, 1),
        shots === 0 ? '-' : percent(hits / shots),
        round(mean(some.map(({ speed = 0 }) => speed)), 2),
      ]
    })
  const head = [
    'who',
    'deaths',
    'by a rock',
    'by a shot',
    'by a crash',
    'half live less than',
    'points a ship',
    'shots a ship',
    'hits',
    'speed at the end',
  ]
  return table([head, ...rows])
}

const NOT_COMPARABLE =
  '  Not comparable: this session counted much that was outside of the picture.'

/** What the player saw, for each kind of game. */
function describeWorld(session: StoredSession): string {
  const seen = read(session, worldSeen)
  if (seen.some(({ version }) => version !== 2)) return NOT_COMPARABLE
  const games = read(session, gameStarted)
  const rows = groupBy(seen, ({ at }) => {
    const game = games.findLast((each) => each.at <= at)
    return game === undefined ? 'unknown' : nameOfGame(game)
  }).map(([game, worlds]) => {
    const average = (field: 'rocks' | 'ships' | 'company') =>
      mean(worlds.map((world) => world[field]))
    return [
      game,
      round(sum(worlds.map(({ seconds }) => seconds)) / 60, 1),
      round(average('rocks'), 1),
      round(
        quantile(
          worlds.map(({ most }) => most),
          0.9
        )
      ),
      percent(
        worlds.filter(({ fewest }) => fewest === 0).length / worlds.length
      ),
      round(average('ships'), 1),
      percent(average('company')),
      ...describeNear(worlds.flatMap(({ near }) => near ?? [])),
    ]
  })
  if (rows.length === 0) return '  Nobody has played for ten seconds.'
  const head = [
    'on the screen',
    'minutes',
    'rocks',
    'when many',
    'moments without',
    'ships',
    'time with a ship',
    'rocks near',
    'time with a ship near',
  ]
  return `${table([head, ...rows])}
  When many: one in ten times of ten seconds had a moment with at least so many. Moments without: these had one with none.
  Near: within 16 degrees of the player's ship. The simulations count like this.`
}

const describeNear = (near: Array<{ rocks: number; company: number }>) =>
  near.length === 0
    ? ['-', '-']
    : [
        round(mean(near.map(({ rocks }) => rocks)), 1),
        percent(mean(near.map(({ company }) => company))),
      ]

function describeMeetings(losses: Loss[]): string {
  const others = losses.filter(({ who }) => who !== 'me')
  if (others.length === 0) return '  No opponent was lost.'
  const seen = others.filter((loss) => (loss.seen ?? 0) > 0)
  const isOld = others.some(({ version }) => version !== 2)
  const byPlayer = others.filter(({ by }) => by === 'me')
  const player = losses.filter(({ who }) => who === 'me')
  const byOthers = player.filter(({ cause }) => cause === 'shot')
  const sightings = isOld
    ? NOT_COMPARABLE
    : `  Of ${count(others.length, 'lost opponent')}, the player had seen ${seen.length} at some time, and ${others.filter(({ seenLast }) => seenLast).length} at the end.`
  return `${sightings}
  The player shot or rammed ${byPlayer.length}. Opponents shot the player ${count(byOthers.length, 'time')}.`
}

/** What the envoys of each world made with four ships, the best first. */
function describeLeague(session: StoredSession): string {
  const rows = groupBy(read(session, turnDone), ({ from }) => from)
    .map(([from, turns]) => ({ from, points: turns.map((t) => t.points) }))
    .map(({ from, points }) => ({ from, points, middle: median(points) }))
    .toSorted((a, b) => b.middle - a.middle)
    .map(({ from, points, middle }) => [
      from,
      round(points.length),
      round(middle),
      round(Math.min(...points)),
      round(Math.max(...points)),
    ])
  if (rows.length === 0) return '  No envoy has finished a turn.'
  return table([['world', 'turns', 'the middle one', 'least', 'most'], ...rows])
}

/** How smoothly it ran. */
function describeFrames(session: StoredSession): string {
  const frames = read(session, framesDrawn)
  if (frames.length === 0) return '  Nobody has played for ten seconds.'
  const drawn = sum(frames.map(({ pictures }) => pictures))
  const dropped = sum(frames.map((each) => each.dropped))
  const worst = frames.toSorted((a, b) => b.slowest - a.slowest)[0]
  const lateWhen = (hasMusic: boolean) => {
    const some = frames.filter(({ music }) => music === hasMusic)
    const late = sum(some.map((each) => each.dropped))
    const all = late + sum(some.map(({ pictures }) => pictures))
    return all === 0 ? undefined : percent(late / all)
  }
  const [withMusic, without] = [lateWhen(true), lateWhen(false)]
  const music =
    withMusic === undefined || without === undefined
      ? ''
      : ` With music it was ${withMusic}, and without ${without}.`
  const memory = frames.flatMap((each) => each.memory ?? [])
  const heap =
    memory.length === 0
      ? ''
      : `\n  Memory of the page: ${round(memory[0] ?? 0)} MB at first, ${round(memory.at(-1) ?? 0)} at last, ${round(Math.max(...memory))} at most.`
  return `  ${round(
    1000 /
      quantile(
        frames.map(({ median }) => median),
        0.5
      )
  )} pictures a second. ${percent(dropped / (drawn + dropped))} were left out.${music}
  In half of the time, one picture in a hundred took ${round(
    quantile(
      frames.map(({ slowest }) => slowest),
      0.5
    )
  )} ms or more. The worst was ${round(worst?.slowest ?? 0)} ms, at ${timeOf(worst?.at ?? 0).slice(-5)} with ${count(worst?.ships ?? 0, 'ship')}.${heap}`
}

function describeRounds(session: StoredSession): string {
  const rounds = read(session, roundDone).map(({ seconds, points }) => {
    const { me = 0, ...others } = points
    const best = Math.max(0, ...Object.values(others))
    return `  ${round(seconds)} s: the player ${round(me)}, the best opponent ${round(best)}`
  })
  return rounds.length === 0
    ? '  None was played to its end.'
    : rounds.join('\n')
}

/**
 * The games of a campaign: for each round the points of the player, of all pilots together, and of the best one. A round goes to whoever
 * has more, the player or all of them. The last line says how that would be if only the best pilot counted.
 */
function describeCampaign(session: StoredSession): string {
  const games = read(session, campaignGameDone)
  if (games.length === 0) return '  None was played.'
  const rounds = games.flatMap((game) => game.rounds)
  const wins = (against: 'together' | 'best') =>
    rounds.filter((each) => each.mine > each[against]).length
  const rows = games.map((game) => [
    game.world,
    `${game.place}`,
    `${game.tries}`,
    game.won ? 'won' : 'lost',
    `${game.rocks}`,
    `${game.opponents}`,
    ...game.rounds.map(
      ({ mine, together, best }) =>
        `${round(mine)} : ${round(together)} (${round(best)})`
    ),
  ])
  const head = [
    'world',
    'place',
    'try',
    '',
    'rocks',
    'pilots',
    'you : all (best)',
  ]
  return `${table([head, ...rows])}
  The player had more points than all pilots together in ${wins('together')} of ${count(rounds.length, 'round')}, and more than the best one in ${wins('best')}.`
}

/** One page about a session, which answers what one wants to know after it. */
export function report(session: StoredSession): string {
  const { facts, events } = session
  const losses = read(session, shipLost)
  const errors = events
    .filter(({ name }) => name === 'exception')
    .map(({ fields }) => `  ${String(fields['exception.message'])}`)
  const parts = [
    `${timeOf(events[0]?.at ?? 0)}, ${count(Math.round(minutesOf(session)), 'minute')}
Commit ${String(facts['vcs.ref.head.revision'])} (${String(facts['deployment.environment.name'])}), ${String(facts['browser.cores'])} cores, window ${String(facts['browser.window'])}`,
    `Did the pilots get better?\n${describeLearning(session)}`,
    `What do they die of?\n${describeLosses(losses)}`,
    `How good are the envoys of the worlds?\n${describeLeague(session)}`,
    `Did the player meet them?\n${describeMeetings(losses)}`,
    `Were there too many rocks, or too few?\n${describeWorld(session)}`,
    `Rounds\n${describeRounds(session)}`,
    `How hard is the campaign?\n${describeCampaign(session)}`,
    `Did it run smoothly?\n${describeFrames(session)}`,
  ]
  if (errors.length > 0) parts.push(`Errors\n${errors.join('\n')}`)
  return parts.join('\n\n')
}

/** All sessions, the newest first. Its number is what the reader asks for. */
export function list(sessions: StoredSession[]): string {
  const rows = sessions
    .toReversed()
    .map((session, index) => [
      `${index + 1}`,
      timeOf(session.events[0]?.at ?? 0),
      round(minutesOf(session), 1),
      round(read(session, shipLost).length),
      round(read(session, lessonDone).length),
      round(session.bytes / 1000),
      `  ${[...new Set(read(session, gameStarted).map(nameOfGame))].join('; ')}`,
    ])
  const head = ['', 'began', 'minutes', 'deaths', 'lessons', 'kB', '  games']
  return table([head, ...rows])
}
