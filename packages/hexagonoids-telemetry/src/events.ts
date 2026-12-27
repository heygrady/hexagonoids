import { defineEvent } from '@heygrady/telemetry'

/** A population: hunters, miners or generalists, and which world they are from. */
type Population = {
  goal: string
  /** Missing for the populations of Home, and for all in builds where the worlds had none. */
  from?: string
}

/** The version of a pilot. */
type Pilot = Population & { generation: number }

/** A game began, or a world of the overseer. */
export const gameStarted = defineEvent<{
  /** `arena`, `campaign` or `overseer`, or the name of a developer tool. */
  game: string
  /** Which world of the catalogue it is on. The first builds do not say, and they had only Home. */
  world?: string
  /** What the player chose. A small world has fewer, and a giant has more. */
  opponents?: number
  /** A word such as `medium`. In a campaign it is the number of large rocks on Home. */
  rocks?: string
  population?: string
  /** The generations that each population has had by then, by the name of its world. Those of Home have the name of a goal. */
  generations?: Record<string, number>
}>('hexagonoids.game')

/** A population of pilots has a new generation. */
export const generationDone = defineEvent<
  Population & {
    /** It lives for one game only, and nothing of it is saved. */
    fresh: boolean
    generation: number
    /** What the best network got in training, and what all of them got on average. */
    best: number
    average?: number
    species: number
    /** Of the best network. */
    links: number
    /** How long this generation took. */
    ms: number
    workers: number
  }
>('hexagonoids.generation')

/** A champion has flown in games that had no part in its training. See `tryOut` in the app. */
export const trialDone = defineEvent<
  Population & {
    fresh: boolean
    /** The one that it is the champion of. */
    generation: number
    /** What a pilot made there, on average. */
    points: number
  }
>('hexagonoids.trial')

/** A population has learned while one of its ships was away. */
export const lessonDone = defineEvent<
  Population & {
    fresh: boolean
    /** How many generations its lost ships were still worth at the start. More than it finished means that it is behind. */
    owed: number
    /** How many it finished. */
    generations: number
    ms: number
  }
>('hexagonoids.lesson')

/** The best network of a generation. The network itself is the attachment, so that it can fly in the engine without a page. */
export const championKept = defineEvent<
  Population & {
    fresh: boolean
    generation: number
    best: number
  }
>('hexagonoids.champion')

/** A ship was lost. */
export const shipLost = defineEvent<
  {
    /** The first version, which had no number, took much for seen that was outside of the picture. */
    version: 2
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
    /** The part of that time that the person saw it, from 0 to 1. Missing for the person. */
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

/** The three rounds on a world of a campaign are over. */
export const campaignGameDone = defineEvent<{
  world: string
  /** Its place in the order, from 1 on. */
  place: number
  /** Which game on this world it was, from 1 on. */
  tries: number
  /** Whether the next world is open now. */
  won: boolean
  /** How much rock there was, counted in large ones on Home, and how many pilots. */
  rocks: number
  opponents: number
  /** The points of the person in each round, of the best pilot, and of all pilots together. */
  rounds: Array<{ mine: number; best: number; together: number }>
}>('hexagonoids.campaign')

/** The envoy of a world has lost its last ship in the arena on Home. These points decide its place in the league. */
export const turnDone = defineEvent<{
  from: string
  /** What it made with all of its ships. They can be from more than one round, and from more than one game. */
  points: number
}>('hexagonoids.turn')

/** What the person saw in the last ten seconds: what has its middle in the picture, also from further away. */
export const worldSeen = defineEvent<{
  /** The first version, which had no number, counted much that was outside of the picture. */
  version: 2
  seconds: number
  /** Rocks on the screen: on average, and the fewest and the most at one moment. */
  rocks: number
  fewest: number
  most: number
  /** Ships of others on the screen, on average. */
  ships: number
  /** The part of the time with at least one of them, from 0 to 1. */
  company: number
  /**
   * The same within 16 degrees of the person's ship, for the time that there was one. The simulations count like this. They
   * have no camera.
   */
  near?: { rocks: number; ships: number; company: number }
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
