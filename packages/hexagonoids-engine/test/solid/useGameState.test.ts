import { describe, expect, it } from 'vite-plus/test'
import { useGameState } from '../../src/features/solid/index.js'
import { inRoot } from '../helpers/inRoot.js'

describe('useGameState', () => {
  it('throws when called outside a provider', () => {
    expect(() => inRoot(() => useGameState())).toThrow(
      'useGameState must be used within GameStateProvider'
    )
  })
})
