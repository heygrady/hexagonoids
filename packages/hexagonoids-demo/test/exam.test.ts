import { randomAgent } from '@heygrady/hexagonoids-environment'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import { examine, examSeeds } from '../src/features/exam/examine.js'
import { runMainCli } from '../src/main.js'

const pressing = (inputs: Partial<ReturnType<typeof randomAgent>>) => ({
  name: 'test',
  createAgent: () => () => ({
    thrust: false,
    fire: false,
    left: false,
    right: false,
    ...inputs,
  }),
})

describe('examine', () => {
  it('plays whole games and gives the same answer twice', () => {
    const candidate = { name: 'random', createAgent: () => randomAgent }
    const first = examine(candidate, examSeeds(5))

    expect(first).toEqual(examine(candidate, examSeeds(5)))
    expect(first.games).toBe(5)
    // The first ship and three more.
    expect(first.crashes).toBe(4)
    expect(first.outOfTime).toBe(0)
    expect(first.points).toBeGreaterThan(0)
    expect(first.pointsError).toBeGreaterThan(0)
  })

  it('counts a button that stays down as one press', () => {
    const result = examine(pressing({ fire: true }), examSeeds(1))

    expect(result.held).toEqual({ thrust: 0, fire: 1, left: 0, right: 0 })
    expect(result.pressesPerSecond * result.seconds).toBeCloseTo(1, 0)
  })

  it('says when a game ran out of time', () => {
    const result = examine(pressing({}), examSeeds(2), {
      maxTicks: 10,
      dtMs: 33,
      useFastThrust: true,
    })

    expect(result.outOfTime).toBe(1)
    expect(result.points).toBe(0)
    expect(result.hitsPerShot).toBe(0)
  })
})

describe('exam command', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reports the two references', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    expect(await runMainCli(['exam', '--games', '2'])).toBe(0)
    const lines = log.mock.calls.map(([line]) => String(line))
    expect(lines.filter((line) => line.includes(' points '))).toHaveLength(2)
  })

  it('refuses an option that it does not know', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(await runMainCli(['exam', '--game', '2'])).toBe(1)
  })
})
