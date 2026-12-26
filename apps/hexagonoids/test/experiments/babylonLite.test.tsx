/**
 * EXPERIMENT, to be removed with `src/experiments/babylon-lite`.
 *
 * Plays the whole game as it is today, and works every picture out a second time with the plain frame. The two
 * have to agree on where everything is, on the camera, on the light, and on who crashes. See `Shadow.tsx`.
 */

import type { ReactiveEngine } from '@heygrady/hexagonoids-engine/solid'
import { fireEvent } from '@testing-library/dom'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as ReactiveEngine | undefined,
  /** Observe mode's training calls this with its best agent. */
  showAgent: undefined as ((event: unknown) => void) | undefined,
  /** What the agent does at its nth decision. */
  decide: (_decision: number): number[] => [0, 0, 0, 0],
}))

vi.mock('@babylonjs/core/Engines/engine', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine')
  class Engine extends NullEngine {
    constructor(private readonly canvas: HTMLCanvasElement) {
      super({
        renderWidth: 1280,
        renderHeight: 720,
        textureSize: 256,
        deterministicLockstep: false,
        lockstepMaxSteps: 1,
      })
    }
    override getRenderingCanvas() {
      return this.canvas
    }
  }
  return { Engine }
})
vi.mock('@heygrady/hexagonoids-engine/solid', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@heygrady/hexagonoids-engine/solid')>()
  const createReactiveEngine: typeof original.createReactiveEngine = (
    options,
    hooks
  ) => {
    const seeded = { ...options, seed: 'shadow' }
    mocks.engine = original.createReactiveEngine(seeded, hooks)
    return mocks.engine
  }
  return { ...original, createReactiveEngine }
})
// Training needs web workers. The test hands over an agent of its own.
vi.mock(
  '../../src/components/hexagonoids/modes/training/createObserveTrainingAdapter',
  () => {
    let decisions = 0
    return {
      createObserveTrainingAdapter: () => ({
        start: async () => {},
        stop: async () => {},
        onStatus: () => () => {},
        onGenerationBest: (callback: (event: unknown) => void) => {
          mocks.showAgent = callback
          return () => {}
        },
      }),
      organismToExecutor: () => ({
        execute: () => mocks.decide(decisions++),
        forward: () => mocks.decide(decisions++),
      }),
    }
  }
)

import { act, cleanUpGame, renderGame } from '../helpers/renderGame'

vi.setConfig({ testTimeout: 120_000 })

beforeEach(() => {
  // Each game has modules of its own, so the stand-in for the sounds needs the same ones. See `renderGame`.
  vi.doMock(
    '../../src/components/hexagonoids/sound',
    () => import('../../src/experiments/babylon-lite/Shadow')
  )
})

afterEach(() => {
  cleanUpGame()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ']

/** Someone who turns, thrusts and fires, and does something else every 12 pictures. */
const holds = (picture: number): boolean[] => {
  let a = Math.imul(Math.floor(picture / 12) + 1, 0x9e3779b1)
  a = Math.imul(a ^ (a >>> 15), 0x85ebca6b)
  a ^= a >>> 13
  const turn = a & 7
  return [
    turn < 2,
    turn >= 2 && turn < 4,
    ((a >>> 3) & 7) < 4,
    ((a >>> 6) & 7) < 6,
  ]
}

const press = (key: string) => {
  act(() => fireEvent.keyDown(window, { key }))
  act(() => fireEvent.keyUp(window, { key }))
}

const play = (game: { frames: () => void }, pictures: number) => {
  let held: boolean[] = []
  for (let picture = 0; picture < pictures; picture++) {
    const wanted = holds(picture)
    for (const [i, key] of KEYS.entries()) {
      if (wanted[i] === (held[i] ?? false)) continue
      const type = wanted[i] ? 'keyDown' : 'keyUp'
      act(() => fireEvent[type](window, { key }))
    }
    held = wanted
    game.frames()
  }
}

/** What is wrong with the comparison so far. */
const faults = (): string[] => {
  const report = window.shadow?.report
  if (report === undefined) return ['nothing was compared']
  const { camera, crashChecks, differences, furthest, opacity } = report
  const { pictures, things } = report
  // The two measure the globe under the corners of the screen in different ways. So what is just at the edge can
  // go a picture earlier in one of them.
  const atEdge = differences.filter((what) => /today, and \d+ here$/.test(what))
  const checks = {
    'too little was in the picture': things > pictures,
    'nobody crashed': crashChecks.yes > 0,
    'nobody just missed': crashChecks.yes < crashChecks.asked,
    [`things are ${furthest} apart`]: furthest < 1e-5,
    [`the opacity of a cell is ${opacity} apart`]: opacity < 1e-5,
    [`the camera is ${camera} radians off`]: camera < 1e-5,
    [`${atEdge.length} pictures differ`]: atEdge.length < pictures / 1000,
  }
  return [
    ...differences.filter((what) => !atEdge.includes(what)),
    ...Object.entries(checks).flatMap(([what, good]) => (good ? [] : [what])),
  ]
}

it('works out the same pictures in Play', async () => {
  const game = await renderGame(() => mocks.engine)
  game.frames(30)
  press(' ')
  play(game, 6000)
  expect(faults()).toEqual([])
})

it('works out the same pictures in an arena with 10 opponents', async () => {
  localStorage.setItem(
    'hexagonoids:settings',
    JSON.stringify({ sound: false, opponents: 10 })
  )
  const game = await renderGame(() => mocks.engine)
  game.frames(30)
  for (const key of ['ArrowDown', ' ', ' ']) press(key)
  expect(game.state.players.size).toBe(11)
  play(game, 6000)
  expect(faults()).toEqual([])
})

it('works out the same pictures in observe mode', async () => {
  mocks.decide = (decision) => holds(decision).map(Number)
  const game = await renderGame(() => mocks.engine, 'observe')
  game.frames(30)
  mocks.showAgent?.({ generation: 1, fitness: 1, organism: {} })
  game.frames(3000)
  // The next crash ends the game, and a better agent starts another. That sets the clock back.
  mocks.showAgent?.({ generation: 2, fitness: 2, organism: {} })
  game.engine.mutate(() => {
    game.player().lives = 0
  })
  for (let i = 0; i < 10_000 && window.shadow?.report.games === 1; i++) {
    game.frames()
  }
  game.frames(1500)
  expect(window.shadow?.report.games).toBe(2)
  expect(faults()).toEqual([])
})
