import { defineEvent } from '@heygrady/telemetry'

/** The version of a hunter, miner or generalist, and how far it is. */
interface Pilot {
  goal: string
  generation: number
}

/** A game began, or a world of the overseer. */
export const gameStarted = defineEvent<{
  /** `single`, `arena` or `overseer`, or the name of a developer tool. */
  game: string
  opponents?: number
  rocks?: string
  population?: string
  /** The generations that the pilots for each goal have had by then. */
  generations?: Record<string, number>
}>('hexagonoids.game')

/** A population of pilots has a new generation. */
export const generationDone = defineEvent<{
  goal: string
  /** It lives for one game only, and nothing of it is saved. */
  fresh: boolean
  generation: number
  /** What the best network got in training, and what all of them got on average. */
  best: number
  average?: number
  /** The points of a pilot in games that had no part in its training, on average. See `tryOut` in the app. */
  trial?: number
  species: number
  /** Of the best network. */
  links: number
  /** How long this generation took. */
  ms: number
  workers: number
}>('hexagonoids.generation')

/** A population has learned while one of its ships was away. */
export const lessonDone = defineEvent<{
  goal: string
  fresh: boolean
  /** How many generations its lost ships were still worth at the start. More than it finished means that it is behind. */
  owed: number
  /** How many it finished. */
  generations: number
  ms: number
}>('hexagonoids.lesson')

/** The best network of a generation. The network itself is the attachment, so that it can fly in the engine without a page. */
export const championKept = defineEvent<{
  goal: string
  fresh: boolean
  generation: number
  best: number
}>('hexagonoids.champion')

/** A ship was lost. */
export const shipLost = defineEvent<
  {
    /** `me` or the name of an opponent. */
    who: string
    cause: 'rock' | 'shot' | 'ship' | 'unknown'
    /** Who fired, or whose ship it was. For a rock its size: 0 is small and 2 is large. */
    by?: string | number
    /** The speed at the crash, as a part of the top speed, and whether the engine was on. */
    speed?: number
    thrust?: boolean
    /** How long this ship flew, and what it did in that time. */
    seconds: number
    points: number
    shots: number
    rocksHit: number
    shipsHit: number
    /** The part of that time that it was on the person's screen, from 0 to 1. Missing for the person. */
    seen?: number
    /** Whether the person saw the crash. */
    seenLast?: boolean
    // The network that flew it. Missing for a person and for a rule-based pilot.
  } & Partial<Pilot>
>('hexagonoids.death')

/** A round of the arena is over. */
export const roundDone = defineEvent<{
  number: number
  seconds: number
  /** Of each player. */
  points: Record<string, number>
}>('hexagonoids.round')

/** What was around the person in the last ten seconds. */
export const worldSeen = defineEvent<{
  seconds: number
  /** Rocks on the screen: on average, and the fewest and the most at one moment. */
  rocks: number
  fewest: number
  most: number
  /** Ships of others on the screen, on average. */
  ships: number
  /** The part of the time with at least one of them, from 0 to 1. */
  company: number
  /** How far away the camera is. 1 is the normal distance. */
  zoom: number
}>('hexagonoids.world')

/** How smoothly the last ten seconds ran. Times are from one picture to the next, in milliseconds. */
export const framesDrawn = defineEvent<{
  pictures: number
  median: number
  /** One in a hundred took at least this long. */
  slowest: number
  /** Pictures that were left out, going by the median. */
  dropped: number
  /** Megabytes that the scripts of the page hold, where the browser tells it. */
  memory?: number
  /** Ships in the whole world. */
  ships: number
}>('hexagonoids.frames')

/** What an event holds. */
export type FieldsOf<Event> = Event extends { readonly fields?: infer Fields }
  ? NonNullable<Fields>
  : never
