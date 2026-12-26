import type { Champion } from '@neat-evolution/evolution-session'
import { expect, it, vi } from 'vite-plus/test'

vi.mock('@neat-evolution/evolution-session', () => ({
  // A network is hard to tell from another. So each test gets the champion back.
  championExecutor: (_algorithm: unknown, champion: Champion) => champion,
}))

import { createFleet } from '../../src/components/hexagonoids/training/fleet'

const champion = (generation: number) =>
  ({ generation, fitness: 1000 - generation }) as Champion

/** The generations of the next heroes. */
const picks = (fleet: ReturnType<typeof createFleet>, count: number) =>
  Array.from({ length: count }, () =>
    Reflect.get(fleet.pick() ?? {}, 'generation')
  )

it('has no hero before the first generation is done', () => {
  expect(createFleet().pick()).toBeUndefined()
})

it('lets the populations take turns, the newest heroes first', () => {
  const fleet = createFleet()
  for (const generation of [1, 2]) fleet.add('hunter', champion(generation))
  for (const generation of [11, 12]) fleet.add('miner', champion(generation))
  fleet.add('generalist', champion(21))
  expect(picks(fleet, 6)).toEqual([2, 12, 21, 1, 11, 2])
})

it('keeps its heroes until a population that starts again has caught up', () => {
  const fleet = createFleet()
  for (const generation of [7, 8, 9]) fleet.add('miner', champion(generation))
  for (const generation of [1, 2, 8]) fleet.add('miner', champion(generation))
  expect(picks(fleet, 3)).toEqual([9, 8, 7])
  fleet.add('miner', champion(9))
  fleet.add('miner', champion(10))
  expect(picks(fleet, 3)).toEqual([10, 9, 9])
})

it('drops the oldest hero, even when its score was the highest', () => {
  const fleet = createFleet()
  for (const generation of [1, 2, 3, 4])
    fleet.add('miner', champion(generation))
  expect(picks(fleet, 4)).toEqual([4, 3, 2, 4])
})
