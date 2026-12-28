/**
 * How good the envoys of each colony are in the arena on Home, and whose turn it is to go there.
 *
 * A turn is four ships, as on the scoreboard. But that starts again with each round, and then a turn is cut off. A long turn is a
 * good one, so mostly the best would be missing. So the ships are counted here, from one round and one game to the next.
 */

import {
  PLAYER_STARTING_LIVES,
  type GameState,
} from '@heygrady/hexagonoids-engine'

import { isRecord, readStored, writeStored } from '../utils/storage'
import { COLONY_IDS, type ColonyId, isColony } from '../worlds/colonies'

export const LEAGUE_KEY = 'hexagonoids:league'

/** The first ship, and the lives. */
const SHIPS = PLAYER_STARTING_LIVES + 1

/** So many turns of a world count, the last ones. */
export const TURNS = 20

interface Standing {
  /** The points of its last turns, the newest first. */
  turns: number[]
  /** The turn that is on: its points so far, and how many ships it has lost. */
  points: number
  lost: number
}

interface League {
  /** Who has waited longest for a flight to Home comes first. */
  line: ColonyId[]
  standings: Record<ColonyId, Standing>
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

const readStanding = (value: unknown): Standing => {
  const { turns, points, lost } = isRecord(value) ? value : {}
  return {
    turns: Array.isArray(turns) ? turns.filter(isCount).slice(0, TURNS) : [],
    points: isCount(points) ? points : 0,
    lost: isCount(lost) ? lost : 0,
  }
}

/** What was saved. Whatever makes no sense is as at first. */
function load(): League {
  const stored = readStored(LEAGUE_KEY)
  const { line, standings } = isRecord(stored) ? stored : {}
  const saved = isRecord(standings) ? standings : {}
  const known = Array.isArray(line) ? line.filter(isColony) : []
  return {
    line: [...new Set([...known, ...COLONY_IDS])],
    standings: Object.fromEntries(
      COLONY_IDS.map((world) => [world, readStanding(saved[world])])
    ) as Record<ColonyId, Standing>,
  }
}

/** It is in memory too, so that it also works when the browser blocks storage. */
let league: League | undefined
const current = () => (league ??= load())
const save = () => writeStored(LEAGUE_KEY, current())

/** The worlds that send the next envoys, so many of them. */
export const nextEnvoys = (count: number): ColonyId[] =>
  current().line.slice(0, count)

/** Give the opponents of a new game to the next worlds. These go to the end of the line. */
export function sendEnvoys({ players }: Pick<GameState, 'players'>): void {
  const seats = [...players.values()].filter(({ opponent }) => opponent)
  const { line } = current()
  if (seats.length <= line.length) {
    const going = line.splice(0, seats.length)
    for (const [i, world] of going.entries()) {
      const seat = seats[i]
      if (seat !== undefined) seat.from = world
    }
    line.push(...going)
  } else {
    for (const [i, seat] of seats.entries()) {
      seat.from = line[i % line.length] ?? 'home'
    }
  }
  save()
}

/** An envoy has made points. */
export function addPoints(world: ColonyId, points: number): void {
  current().standings[world].points += points
}

/** An envoy has lost a ship. Returns the points of its turn if that is over now. */
export function loseShip(world: ColonyId): number | undefined {
  const standing = current().standings[world]
  standing.lost++
  let done: number | undefined
  if (standing.lost >= SHIPS) {
    done = standing.points
    standing.turns = [done, ...standing.turns].slice(0, TURNS)
    standing.points = 0
    standing.lost = 0
  }
  save()
  return done
}

/** What a world has done on Home lately. */
export interface LeagueRow {
  /** How many turns that is from, at most `TURNS`. */
  turns: number
  /** The points of the middle one. A lucky turn does not move it much. Undefined without any. */
  middle: number | undefined
}

export function rowOf(world: ColonyId): LeagueRow {
  const turns = current().standings[world].turns.toSorted((a, b) => a - b)
  const half = turns.length / 2
  const [low, high] = [turns[Math.ceil(half) - 1], turns[Math.floor(half)]]
  const middle =
    low === undefined || high === undefined ? undefined : (low + high) / 2
  return { turns: turns.length, middle }
}

/** Forget all of it. */
export function clearLeague(): void {
  league = undefined
  try {
    localStorage.removeItem(LEAGUE_KEY)
  } catch {
    // Without storage there is nothing to forget.
  }
}
