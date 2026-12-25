import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createReactiveEngine,
  useEntityPool,
} from '../../src/features/solid/index.js'
import { resetIdCounter, spawnWave, startPlayer } from '../../src/index.js'
import { inRoot } from '../helpers/inRoot.js'
import { pointFromLatLng } from '../helpers/points.js'

describe('useEntityPool', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('returns ship pool accessor for ship entity type', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const ids = inRoot(() => useEntityPool(engine, 'ship'))

    expect(ids()).toHaveLength(0)

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))

    expect(ids().length).toBeGreaterThan(0)
    expect(ids()).toEqual(engine.shipIds())
  })

  it('returns rock pool accessor for rock entity type', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const ids = inRoot(() => useEntityPool(engine, 'rock'))

    expect(ids()).toHaveLength(0)

    engine.mutate((state) =>
      spawnWave(state, pointFromLatLng(0, 0), 4, engine.rng)
    )

    expect(ids().length).toBeGreaterThan(0)
    expect(ids()).toEqual(engine.rockIds())
  })

  it('returns bullet pool accessor for bullet entity type', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const ids = inRoot(() => useEntityPool(engine, 'bullet'))

    expect(ids()).toHaveLength(0)
    expect(ids()).toEqual(engine.bulletIds())
  })
})
