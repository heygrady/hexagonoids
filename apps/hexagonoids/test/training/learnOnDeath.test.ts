import {
  ARENA_ENTRY_PERIOD,
  ARENA_RETURN_PERIOD,
  type GameState,
  type PlayerState,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import type {
  Champion,
  EvolveLimits,
  Generation,
} from '@neat-evolution/evolution-session'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import {
  learnOnDeath,
  learningUntil,
} from '../../src/components/hexagonoids/training/learnOnDeath'

/** Two populations: the first one has the first two ships. */
type Name = 'red' | 'blue'
const populationOf = ({ id, opponent }: PlayerState): Name | undefined => {
  if (!opponent) return undefined
  return id === 'opponent-3' ? 'blue' : 'red'
}

/** An arena in which all three opponents fly, after ten seconds of the game. */
function arena(): GameState {
  const sim = WasmSimulation.create({ seed: 'learn', personId: 'player-1' })
  sim.startArena(3)
  const { state } = sim
  state.now += 10_000
  for (const player of state.players.values()) player.alive = true
  sim.dispose()
  return state
}

const crash = (state: GameState, id: string) => {
  const player = state.players.get(id)
  if (player === undefined) throw new Error(`No ${id}`)
  player.alive = false
  player.diedAt = state.now
}
const comeBack = (state: GameState, id: string) => {
  const player = state.players.get(id)
  if (player !== undefined) player.alive = true
}

describe('who learns', () => {
  it('is nobody while everybody flies', () => {
    expect(learningUntil(arena(), populationOf)).toEqual(new Map())
  })

  it('is the population of a ship that is away, until the last one is back', () => {
    const state = arena()
    crash(state, 'opponent-1')
    const first = state.now + ARENA_RETURN_PERIOD
    expect(learningUntil(state, populationOf)).toEqual(
      new Map([['red', first]])
    )

    state.now += 1000
    crash(state, 'opponent-2')
    crash(state, 'opponent-3')
    const all = new Map([
      ['red', first + 1000],
      ['blue', first + 1000],
    ])
    expect(learningUntil(state, populationOf)).toEqual(all)
    comeBack(state, 'opponent-2')
    comeBack(state, 'opponent-3')
    expect(learningUntil(state, populationOf)).toEqual(
      new Map([['red', first]])
    )
  })

  it('is everybody at the start of a game, until their ships come in', () => {
    const sim = WasmSimulation.create({ seed: 'learn', personId: 'player-1' })
    sim.startArena(3)
    const { state } = sim
    sim.dispose()
    const until = learningUntil(state, populationOf)
    expect(until.get('blue')).toBeCloseTo(state.now + ARENA_ENTRY_PERIOD)
    expect(until.get('red')).toBeCloseTo(
      state.now + (2 / 3) * ARENA_ENTRY_PERIOD
    )
  })

  it('is nobody when a person crashes, or once a ship is due back', () => {
    const state = arena()
    crash(state, 'player-1')
    expect(learningUntil(state, populationOf).size).toBe(0)
    crash(state, 'opponent-1')
    state.now += ARENA_RETURN_PERIOD
    expect(learningUntil(state, populationOf).size).toBe(0)
  })

  it('is the same between two rounds, because the world goes on', () => {
    const state = arena()
    state.endedAt = state.now
    crash(state, 'opponent-1')
    expect([...learningUntil(state, populationOf).keys()]).toEqual(['red'])
  })
})

describe('learning on a death', () => {
  type Report = (name: Name, generation: Generation) => void

  /** Stands for the workers. A population evolves from `evolve` until the test ends it, or until `stop`. */
  function start() {
    const running = new Map<Name, (reason: 'stopped' | 'time') => void>()
    const evolve = vi.fn(
      (name: Name, _limits?: EvolveLimits) =>
        new Promise<'stopped' | 'time'>((resolve, reject) => {
          if (running.has(name)) reject(new Error(`${name} evolves already`))
          running.set(name, resolve)
        })
    )
    const finish = async (name: Name, reason: 'stopped' | 'time' = 'time') => {
      running.get(name)?.(reason)
      running.delete(name)
      await new Promise((resolve) => setTimeout(resolve))
    }
    const stop = vi.fn((name: Name) => finish(name, 'stopped'))
    const close = vi.fn(async () => {})
    let report: Report = () => {}
    const onGeneration = vi.fn()
    const onLesson = vi.fn()
    const learning = learnOnDeath<Name>({
      start: (hear) => {
        report = hear
        return { evolve, stop, close }
      },
      populationOf,
      onGeneration,
      onLesson,
    })
    /** A generation is done, so long after the start of the lesson. */
    const generation = (name: Name, elapsedMs: number, champion = {}) =>
      report(name, { champion, elapsedMs } as Generation)
    /** How long the lessons may last, in seconds. */
    const lessons = () =>
      evolve.mock.calls.map(([name, limits]) => [name, limits?.secondsLimit])
    return {
      ...learning,
      evolve,
      stop,
      close,
      finish,
      generation,
      lessons,
      onGeneration,
      onLesson,
      isRunning: (name: Name) => running.has(name),
    }
  }
  afterEach(() => vi.restoreAllMocks())

  it('begins when a ship is lost, and lasts until it is back', async () => {
    const state = arena()
    const { look, lessons, finish, generation } = start()
    look(state)
    expect(lessons()).toEqual([])

    crash(state, 'opponent-1')
    look(state)
    look(state)
    expect(lessons()).toEqual([['red', 4]])

    generation('red', 300)
    await finish('red')
    state.now += ARENA_RETURN_PERIOD
    look(state)
    comeBack(state, 'opponent-1')
    look(state)
    expect(lessons()).toHaveLength(1)
  })

  it('begins no generation that would not be done in time', async () => {
    const state = arena()
    const { look, lessons, finish, generation } = start()
    crash(state, 'opponent-1')
    look(state)
    // The first took 300 ms and the second 500.
    generation('red', 300)
    generation('red', 800)
    state.now += 1000
    crash(state, 'opponent-2')
    await finish('red')
    look(state)
    expect(lessons()).toEqual([
      ['red', 4],
      ['red', 3.5],
    ])

    // Nobody else was lost, and there is no time for another one.
    generation('red', 500)
    state.now += 3600
    await finish('red')
    look(state)
    expect(lessons()).toHaveLength(2)
  })

  it('has at least one generation after each death, also on a slow computer', async () => {
    const state = arena()
    const { look, lessons, finish, generation } = start()
    crash(state, 'opponent-3')
    look(state)
    generation('blue', 6000)
    await finish('blue')
    look(state)
    expect(lessons()).toHaveLength(1)

    state.now += 6000
    comeBack(state, 'opponent-3')
    crash(state, 'opponent-3')
    look(state)
    // No time is left after the first one.
    expect(lessons().at(-1)).toEqual(['blue', -2])
  })

  describe('on a slow computer', () => {
    /** Loses a ship again, a moment after it was back. */
    const crashAgain = (
      state: GameState,
      id: string,
      look: (state: GameState) => void
    ) => {
      comeBack(state, id)
      look(state)
      crash(state, id)
      look(state)
    }

    it('gives each lost ship its generation, and then rests', async () => {
      const state = arena()
      const { look, evolve, finish, generation, onLesson } = start()
      look(state)
      // Three are lost while the first generation runs, which takes six seconds.
      crash(state, 'opponent-1')
      look(state)
      state.now += 1000
      crash(state, 'opponent-2')
      look(state)
      state.now += 4500
      crashAgain(state, 'opponent-1', look)
      state.now += 500

      for (let i = 0; i < 3; i++) {
        expect(evolve).toHaveBeenCalledTimes(i + 1)
        generation('red', 6000)
        await finish('red')
        look(state)
        state.now += 6000
      }
      look(state)
      expect(evolve).toHaveBeenCalledTimes(3)
      const lesson = { generations: 1, milliseconds: expect.any(Number) }
      expect(onLesson.mock.calls).toEqual([
        ['red', { ...lesson, owed: 1 }],
        ['red', { ...lesson, owed: 2 }],
        ['red', { ...lesson, owed: 1 }],
      ])
    })

    it('catches up in one go, and owes no more than ten', async () => {
      const state = arena()
      const { look, evolve, finish, generation } = start()
      for (let i = 0; i < 15; i++) {
        state.now++
        crashAgain(state, 'opponent-3', look)
      }
      state.now += 6000
      generation('blue', 6000)
      await finish('blue')
      look(state)
      expect(evolve).toHaveBeenCalledTimes(2)
      expect(evolve).toHaveBeenLastCalledWith('blue', { generations: 9 })
    })

    it('owes nothing any more after a pause', async () => {
      const state = arena()
      const { look, rest, evolve, finish } = start()
      look(state)
      crash(state, 'opponent-1')
      crash(state, 'opponent-2')
      look(state)
      state.now += ARENA_RETURN_PERIOD
      rest()
      await finish('red')
      look(state)
      expect(evolve).toHaveBeenCalledOnce()
    })

    it('owes nothing for the ships that come in at the start of a game', async () => {
      const state = arena()
      const { look, evolve, finish } = start()
      look(state)
      const sim = WasmSimulation.create({ seed: 'next', personId: 'player-1' })
      sim.startArena(3)
      const next = sim.state
      sim.dispose()
      look(next)
      expect(evolve).toHaveBeenCalledTimes(2)
      next.now += ARENA_ENTRY_PERIOD
      await finish('red')
      await finish('blue')
      look(next)
      expect(evolve).toHaveBeenCalledTimes(2)
    })

    it('owes nothing for the ships of another world, which wait there', async () => {
      const state = arena()
      const { look, evolve, finish } = start()
      look(state)
      const sim = WasmSimulation.create({
        seed: 'there',
        world: worldOf('pale'),
        personId: 'player-1',
      })
      sim.startArena(3)
      const there = sim.state
      sim.dispose()
      // Its clock can be ahead, and its ships were due back long ago.
      there.now = state.now + 60_000
      look(there)
      await finish('red')
      look(there)
      expect(evolve).not.toHaveBeenCalled()
    })
  })

  it('gives a fast computer nothing more to do for several lost ships', async () => {
    const state = arena()
    const { look, lessons, finish, generation, onLesson } = start()
    look(state)
    crash(state, 'opponent-1')
    crash(state, 'opponent-2')
    look(state)
    for (let i = 1; i <= 13; i++) generation('red', i * 300)
    state.now += 3900
    await finish('red')
    look(state)
    state.now += 1000
    look(state)
    expect(lessons()).toEqual([['red', 4]])
    expect(onLesson).toHaveBeenCalledExactlyOnceWith('red', {
      owed: 2,
      generations: 13,
      milliseconds: expect.any(Number),
    })
  })

  it('lets several populations learn at once', () => {
    const state = arena()
    const { look, lessons } = start()
    for (const id of ['opponent-1', 'opponent-2', 'opponent-3']) {
      crash(state, id)
    }
    look(state)
    expect(lessons()).toEqual([
      ['red', 4],
      ['blue', 4],
    ])
  })

  it('stops in a pause, and goes on with the time that was left', async () => {
    const state = arena()
    const { look, rest, stop, lessons, isRunning } = start()
    crash(state, 'opponent-1')
    look(state)
    state.now += 1500
    look(state)
    rest()
    expect(stop).toHaveBeenCalledExactlyOnceWith('red')
    // It is on its way to stop. Two at once would fail.
    look(state)
    expect(lessons()).toHaveLength(1)

    await new Promise((resolve) => setTimeout(resolve))
    look(state)
    expect(lessons().at(-1)).toEqual(['red', 2.5])
    expect(isRunning('red')).toBe(true)
  })

  it('passes on each generation', () => {
    const { generation, onGeneration } = start()
    const champion = { fitness: 1 } as Champion
    generation('blue', 100, champion)
    expect(onGeneration).toHaveBeenCalledExactlyOnceWith('blue', {
      champion,
      elapsedMs: 100,
    })
  })

  it('ends after what runs is saved', async () => {
    const state = arena()
    const { look, end, evolve, close, isRunning } = start()
    crash(state, 'opponent-1')
    look(state)
    const ended = end()
    expect(close).not.toHaveBeenCalled()
    await ended
    expect(isRunning('red')).toBe(false)
    expect(close).toHaveBeenCalledOnce()
    look(state)
    expect(evolve).toHaveBeenCalledOnce()
  })

  it('says once that the workers have failed, and the game goes on', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const state = arena()
    const { look, evolve } = start()
    evolve.mockRejectedValue(new Error('No worker'))
    crash(state, 'opponent-1')
    look(state)
    await new Promise((resolve) => setTimeout(resolve))
    look(state)
    expect(evolve).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledOnce()
  })
})
