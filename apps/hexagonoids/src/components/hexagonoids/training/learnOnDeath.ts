import {
  ARENA_RETURN_PERIOD,
  type GameState,
  type PlayerState,
} from '@heygrady/hexagonoids-engine'
import type {
  EvolveLimits,
  PopulationWorker,
} from '@neat-evolution/evolution-session'

import type { GenerationReport } from './startPopulations'

/** Which population flies a player's ship. Undefined for a person. */
export type PopulationOf<Name extends string> = (
  player: PlayerState
) => Name | undefined

/**
 * The populations that may learn now, and until when, in the time of the game. A population learns while one of its
 * ships is away, and that ends when the last of these is due back. It is the same between two rounds and after the last one, as
 * long as the world goes on.
 */
export function learningUntil<Name extends string>(
  { players, now }: GameState,
  populationOf: PopulationOf<Name>
): Map<Name, number> {
  const until = new Map<Name, number>()
  for (const player of players.values()) {
    const { alive, diedAt } = player
    if (alive || diedAt === null) continue
    const name = populationOf(player)
    const back = diedAt + ARENA_RETURN_PERIOD
    if (name === undefined || back <= now) continue
    until.set(name, Math.max(back, until.get(name) ?? back))
  }
  return until
}

/** The most generations that a population can owe. With 30 ships, a slow computer would never catch up. */
const MOST_OWED = 10

/** What a population did in one go. */
export interface LessonReport {
  /** How many generations its lost ships were still worth when it began. */
  owed: number
  /** How many it finished. */
  generations: number
  milliseconds: number
}

export interface LearnOnDeathOptions<Name extends string> {
  /** Starts the workers that hold the populations. */
  start: (
    onGeneration: (name: Name, generation: GenerationReport) => void
  ) => Pick<PopulationWorker<Name>, 'evolve' | 'stop' | 'close'>
  populationOf: PopulationOf<Name>
  onGeneration: (name: Name, generation: GenerationReport) => void
  /** Hears of each lesson when it is over. */
  onLesson?: ((name: Name, lesson: LessonReport) => void) | undefined
}

export interface LearnOnDeath {
  /** Call this after each step of the game. */
  look: (state: GameState) => void
  /** Stops all learning, until the next `look`. For when the world stands still, or is gone. */
  rest: () => void
  /** Resolves when the populations are saved and the workers are gone. */
  end: () => Promise<void>
}

/** What a population does now. */
interface Lesson {
  /** While it learns, and until its last generation is dropped or saved. */
  running: Promise<void> | undefined
  /** When its last lesson ends, in the time of the game. A later end means that another ship was lost. */
  until: number
  /** How long its last generation took, in milliseconds. */
  generation: number
  /** How long this lesson had lasted then. */
  elapsed: number
  /** How many generations this lesson has finished. */
  generations: number
  /** How many generations its lost ships are still worth. */
  owed: number
}

/**
 * Lets populations evolve only while their ships are away. All of them share the workers, so each is faster when the
 * others have nothing to learn.
 *
 * A generation begins only when it should be done before the ship is back, so on a fast computer no worker is busy while
 * everybody flies. But every lost ship is worth at least one generation. A slow computer goes on after the ship is back, until
 * it has caught up.
 */
export function learnOnDeath<Name extends string>({
  start,
  populationOf,
  onGeneration,
  onLesson,
}: LearnOnDeathOptions<Name>): LearnOnDeath {
  const lessons = new Map<Name, Lesson>()
  /** The players whose ships flew at the last look. */
  const flying = new Set<string>()
  /** The world and the time of the game at the last look. */
  let place: string | undefined
  let last = 0
  let ended = false

  const lessonOf = (name: Name): Lesson => {
    const lesson = lessons.get(name) ?? {
      running: undefined,
      until: 0,
      generation: 0,
      elapsed: 0,
      generations: 0,
      owed: 0,
    }
    lessons.set(name, lesson)
    return lesson
  }

  const populations = start((name, generation) => {
    const lesson = lessons.get(name)
    if (lesson !== undefined) {
      lesson.generation = generation.elapsedMs - lesson.elapsed
      lesson.elapsed = generation.elapsedMs
      lesson.generations++
      lesson.owed = Math.max(0, lesson.owed - 1)
    }
    onGeneration(name, generation)
  })

  const learn = async (name: Name, lesson: Lesson, limits: EvolveLimits) => {
    lesson.elapsed = 0
    lesson.generations = 0
    const { owed } = lesson
    const start = performance.now()
    try {
      await populations.evolve(name, limits)
      const milliseconds = performance.now() - start
      onLesson?.(name, { owed, generations: lesson.generations, milliseconds })
    } catch (error) {
      // The game goes on with the pilots that there are.
      ended = true
      console.error('The pilots of the arena learn no more.', error)
    }
    lesson.running = undefined
  }

  const rest = () => {
    for (const [name, lesson] of lessons) {
      lesson.until = 0
      lesson.owed = 0
      // It fails only when the workers are gone, and `evolve` says why.
      if (lesson.running) populations.stop(name).catch(() => {})
    }
  }

  /** Each ship that has been lost since the last look is worth a generation. One that comes in for the first time is not. */
  const count = ({ players, now, world }: GameState) => {
    // Only a new game sets the clock back. Its ships are new, too, and so are those of another world.
    if (now < last || world.id !== place) flying.clear()
    last = now
    place = world.id
    for (const player of players.values()) {
      if (player.alive) flying.add(player.id)
      else if (flying.delete(player.id)) {
        const name = populationOf(player)
        if (name === undefined) continue
        const lesson = lessonOf(name)
        lesson.owed = Math.min(MOST_OWED, lesson.owed + 1)
      }
    }
  }

  return {
    look: (state) => {
      if (ended) return
      count(state)
      for (const [name, until] of learningUntil(state, populationOf)) {
        const lesson = lessonOf(name)
        const left = until - state.now - lesson.generation
        if (lesson.running || (until <= lesson.until && left <= 0)) continue
        lesson.until = until
        lesson.running = learn(name, lesson, { secondsLimit: left / 1000 })
      }
      // The time is up for these, but they have not caught up.
      for (const [name, lesson] of lessons) {
        const { running, owed } = lesson
        if (running || owed === 0) continue
        lesson.running = learn(name, lesson, { generations: owed })
      }
    },
    rest,
    end: async () => {
      ended = true
      rest()
      for (const { running } of lessons.values()) await running
      await populations.close()
    },
  }
}
