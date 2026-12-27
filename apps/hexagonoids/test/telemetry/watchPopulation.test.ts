import {
  championKept,
  generationDone,
  lessonDone,
  trialDone,
} from '@heygrady/hexagonoids-telemetry'
import {
  type EventType,
  type RecordedEvent,
  setSink,
} from '@heygrady/telemetry'
import type { EvolutionSession } from '@neat-evolution/evolution-session'
import { afterEach, expect, it, vi } from 'vite-plus/test'

import {
  recordLesson,
  recordTrial,
} from '../../src/components/hexagonoids/telemetry/recordLesson'
import { watchPopulation } from '../../src/components/hexagonoids/telemetry/watchPopulation'
import type { PilotsName } from '../../src/components/hexagonoids/training/startPopulations'

afterEach(() => setSink(undefined))

/** A population that does the generations that it is asked for, each in 20 milliseconds. */
function populationAt(number: number) {
  const session = {
    population: {
      organismValues: () => [
        { fitness: 100 },
        { fitness: 201 },
        { fitness: null },
      ],
    },
    onGeneration: undefined as ((generation: object) => unknown) | undefined,
    evolve: async ({ generations = 0 } = {}) => {
      for (let i = 1; i <= generations; i++) {
        number++
        await session.onGeneration?.({
          number,
          species: 4,
          elapsedMs: 20 * i,
          champion: {
            fitness: 201.4,
            genome: { factoryOptions: { links: [1, 2, 3] } },
          },
        })
      }
      return 'done'
    },
  }
  return session
}

function watch(name: PilotsName, number = 0) {
  const events: RecordedEvent[] = []
  setSink((event) => events.push(event))
  const session = populationAt(number)
  const heard = vi.fn()
  session.onGeneration = heard
  watchPopulation(name, session as unknown as EvolutionSession, 6)
  const recorded = <Fields extends object>({ name: type }: EventType<Fields>) =>
    events.filter((event) => event.name === type)
  const fieldsOf = <Fields extends object>(type: EventType<Fields>) =>
    recorded(type).map(({ fields }) => fields as Fields)
  return { session, heard, recorded, fieldsOf }
}

it('records a generation, and leaves the population as it was', async () => {
  const { session, heard, fieldsOf } = watch('hunter')
  expect(await session.evolve({ generations: 2 })).toBe('done')
  expect(heard).toHaveBeenCalledTimes(2)
  expect(fieldsOf(generationDone)).toHaveLength(2)
  expect(fieldsOf(generationDone)[1]).toEqual({
    goal: 'hunter',
    fresh: false,
    generation: 2,
    best: 201,
    average: 151,
    species: 4,
    links: 3,
    ms: 20,
    workers: 6,
  })
})

it('counts the time of a generation from the start of its lesson', async () => {
  const { session, fieldsOf } = watch('fresh:miner')
  await session.evolve({ generations: 1 })
  await session.evolve({ generations: 1 })
  expect(fieldsOf(generationDone)).toEqual([
    expect.objectContaining({ goal: 'miner', fresh: true, ms: 20 }),
    expect.objectContaining({ generation: 2, ms: 20 }),
  ])
})

it('records a lesson', () => {
  const { fieldsOf } = watch('miner')
  recordLesson('fresh:hunter', {
    owed: 3,
    generations: 1,
    milliseconds: 6000.4,
  })
  expect(fieldsOf(lessonDone)).toEqual([
    { goal: 'hunter', fresh: true, owed: 3, generations: 1, ms: 6000 },
  ])
})

it('records a trial', () => {
  const { fieldsOf } = watch('miner')
  recordTrial('miner', 12, 1234.5)
  recordTrial('mars', 3, 800)
  expect(fieldsOf(trialDone)).toEqual([
    { goal: 'miner', fresh: false, generation: 12, points: 1235 },
    { goal: 'hunter', from: 'mars', fresh: false, generation: 3, points: 800 },
  ])
})

it('records the first fifty generations, and then every tenth', async () => {
  const { session, recorded, fieldsOf } = watch('miner', 45)
  await session.evolve({ generations: 60 })
  const numbers = fieldsOf(generationDone).map(({ generation }) => generation)
  expect(numbers).toEqual([46, 47, 48, 49, 50, 60, 70, 80, 90, 100])

  const champions = recorded(championKept)
  expect(champions.map(({ fields }) => fields)).toEqual([
    { goal: 'miner', fresh: false, generation: 50, best: 201 },
    { goal: 'miner', fresh: false, generation: 100, best: 201 },
  ])
  expect(champions[0]?.attachment).toMatchObject({ fitness: 201.4 })
})
