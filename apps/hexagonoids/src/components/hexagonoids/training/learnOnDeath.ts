import {
  ARENA_RETURN_PERIOD,
  type GameState,
} from '@heygrady/hexagonoids-engine'
import type {
  Champion,
  PopulationWorker,
  PopulationWorkerOptions,
} from '@neat-evolution/evolution-session'

/** Which population flies a player's ship. Undefined for a person. */
export type PopulationOf<Name extends string> = (
  playerId: string
) => Name | undefined

/**
 * The populations that may learn now, and until when, in the time of the game. A population learns while one of its
 * ships is away, and that ends when the last of these is due back. A ship that is still away then only waits for a person
 * to fight, and nobody learns from that. After the game nobody learns either.
 */
export function learningUntil<Name extends string>(
  { players, now, endedAt }: GameState,
  populationOf: PopulationOf<Name>
): Map<Name, number> {
  const until = new Map<Name, number>()
  if (endedAt !== null) return until
  for (const { id, alive, diedAt } of players.values()) {
    if (alive || diedAt === null) continue
    const name = populationOf(id)
    const back = diedAt + ARENA_RETURN_PERIOD
    if (name === undefined || back <= now) continue
    until.set(name, Math.max(back, until.get(name) ?? back))
  }
  return until
}

export interface LearnOnDeathOptions<Name extends string> {
  /** Starts the workers that hold the populations. */
  start: (
    onGeneration: NonNullable<PopulationWorkerOptions<Name>['onGeneration']>
  ) => Pick<PopulationWorker<Name>, 'evolve' | 'stop' | 'close'>
  populationOf: PopulationOf<Name>
  /** The best network of each new generation. */
  onChampion: (name: Name, champion: Champion) => void
}

export interface LearnOnDeath {
  /** Call this after each step of the game. */
  look: (state: GameState) => void
  /** Stops all learning, until the next `look`. For a pause, and for the end of a game. */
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
}

/**
 * Lets populations evolve only while their ships are away. All of them share the workers, so each is faster when the
 * others have nothing to learn.
 *
 * A generation begins only when it should be done before the ship is back. So no worker computes while everybody
 * flies. The first generation after a death always runs, or a slow computer would never finish one.
 */
export function learnOnDeath<Name extends string>({
  start,
  populationOf,
  onChampion,
}: LearnOnDeathOptions<Name>): LearnOnDeath {
  const lessons = new Map<Name, Lesson>()
  let ended = false

  const populations = start((name, { champion, elapsedMs }) => {
    const lesson = lessons.get(name)
    if (lesson !== undefined) {
      lesson.generation = elapsedMs - lesson.elapsed
      lesson.elapsed = elapsedMs
    }
    onChampion(name, champion)
  })

  const learn = async (name: Name, lesson: Lesson, milliseconds: number) => {
    lesson.elapsed = 0
    try {
      await populations.evolve(name, { secondsLimit: milliseconds / 1000 })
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
      // It fails only when the workers are gone, and `evolve` says why.
      if (lesson.running) populations.stop(name).catch(() => {})
    }
  }

  return {
    look: (state) => {
      if (ended) return
      for (const [name, until] of learningUntil(state, populationOf)) {
        const lesson = lessons.get(name) ?? {
          running: undefined,
          until: 0,
          generation: 0,
          elapsed: 0,
        }
        lessons.set(name, lesson)
        const left = until - state.now - lesson.generation
        if (lesson.running || (until <= lesson.until && left <= 0)) continue
        lesson.until = until
        lesson.running = learn(name, lesson, left)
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
