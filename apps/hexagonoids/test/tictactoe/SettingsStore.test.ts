import { Activation } from '@neat-evolution/core'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { bindSettingsSetters } from '../../src/components/tictactoe/stores/settings/SettingsSetters'
import {
  AlgorithmType,
  createSettingsStore,
  defaultSettingsState,
} from '../../src/components/tictactoe/stores/settings/SettingsStore'

const storage = vi.hoisted(() => new Map<string, unknown>())

vi.mock('idb-keyval', () => ({
  get: async (key: string) => storage.get(key),
  set: async (key: string, value: unknown) => {
    storage.set(key, value)
  },
  del: async (key: string) => {
    storage.delete(key)
  },
}))

describe('createSettingsStore', () => {
  beforeEach(() => {
    storage.clear()
  })

  it('starts with the defaults when nothing is stored', async () => {
    const [$settings, loaded] = createSettingsStore()
    await loaded

    expect($settings.get()).toEqual(defaultSettingsState)
    expect(storage.size).toBe(0)
  })

  it('restores the settings of the last visit', async () => {
    const [$before, beforeLoaded] = createSettingsStore()
    await beforeLoaded
    const setters = bindSettingsSetters($before)
    setters.setPlayer1Emoji('🚀')
    setters.setDraftAlgorithm(AlgorithmType.HyperNEAT)
    setters.setDraftActivation(Activation.ReLU)
    setters.applyDraftSettings()

    const [$after, afterLoaded] = createSettingsStore()
    await afterLoaded

    expect($after.get()).toEqual({
      committed: {
        ...defaultSettingsState.committed,
        player1Emoji: '🚀',
        algorithm: AlgorithmType.HyperNEAT,
        activation: Activation.ReLU,
      },
      draft: {
        algorithm: AlgorithmType.HyperNEAT,
        activation: Activation.ReLU,
      },
      isOpen: false,
    })
  })

  it('starts every method with the activation that neat-js uses for it', async () => {
    const [$settings, loaded] = createSettingsStore()
    await loaded
    const { setDraftActivation, setDraftAlgorithm } =
      bindSettingsSetters($settings)
    expect($settings.get().draft.activation).toBe(Activation.Tanh)

    setDraftActivation(Activation.ReLU)
    setDraftAlgorithm(AlgorithmType.HyperNEAT)
    expect($settings.get().draft.activation).toBe(Activation.GELU)
  })

  it('starts with NEAT when the stored method is not in the list', async () => {
    storage.set('tictactoe-settings', {
      committed: { algorithm: 'DES-HyperNEAT', generationsPerMatch: 50 },
    })
    const [$settings, loaded] = createSettingsStore()
    await loaded

    expect($settings.get().committed).toEqual({
      ...defaultSettingsState.committed,
      generationsPerMatch: 50,
    })
  })
})
