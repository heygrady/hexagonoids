import { Activation } from '@neat-evolution/core'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { type MapStore, map } from 'nanostores'

import {
  loadSettingsFromStorage,
  saveSettingsToStorage,
} from './SettingsPersistence.js'

/** The methods to choose from. DES-HyperNEAT is left out: one generation can take a minute. */
export enum AlgorithmType {
  NEAT = 'NEAT',
  CPPN = 'CPPN',
  HyperNEAT = 'HyperNEAT',
  ES_HyperNEAT = 'ES-HyperNEAT',
}

// Settings that auto-apply immediately (non-destructive)
export interface AutoApplySettings {
  player1Emoji: string
  player2Emoji: string
  generationsPerMatch: number
}

// Settings that require manual apply (destructive - reset evolution)
export interface ManualApplySettings {
  algorithm: AlgorithmType
  activation: Activation
}

export interface SettingsState {
  // Committed settings (currently active)
  committed: AutoApplySettings & ManualApplySettings
  // Draft settings (staged changes for manual-apply settings)
  draft: ManualApplySettings
  isOpen: boolean
}

/**
 * The activation that neat-js uses for the hidden neurons of a method.
 * @param {AlgorithmType} algorithm - The method
 * @returns {Activation} The activation. CPPN chooses its own, so there it means nothing.
 */
export const defaultActivation = (algorithm: AlgorithmType): Activation => {
  const { hiddenActivation } = {
    hiddenActivation: Activation.Tanh,
    ...algorithms[algorithm].defaultOptions,
  }
  return hiddenActivation
}

const defaultManualApplySettings: ManualApplySettings = {
  algorithm: AlgorithmType.NEAT,
  activation: defaultActivation(AlgorithmType.NEAT),
}

const defaultAutoApplySettings: AutoApplySettings = {
  player1Emoji: '🦄',
  player2Emoji: '🌈',
  generationsPerMatch: 10,
}

export const defaultSettingsState: SettingsState = {
  committed: {
    ...defaultManualApplySettings,
    ...defaultAutoApplySettings,
  },
  draft: { ...defaultManualApplySettings },
  isOpen: false,
}

export type SettingsStore = MapStore<SettingsState>

/**
 * Creates a settings store and returns both the store and a promise that resolves
 * when settings have been loaded from storage.
 * @returns Tuple of [store, loadedPromise]
 */
export const createSettingsStore = (): [SettingsStore, Promise<void>] => {
  const store = map<SettingsState>(defaultSettingsState)

  // Create a promise that resolves when settings are loaded
  const loadedPromise = loadSettingsFromStorage()
    .then((stored) => {
      if (stored !== null && stored !== undefined) {
        const loaded = {
          ...defaultSettingsState.committed,
          ...stored.committed,
        }
        // A method that is not in the list (any more) would train without a way to see it.
        if (!Object.values(AlgorithmType).includes(loaded.algorithm)) {
          Object.assign(loaded, defaultManualApplySettings)
        }
        store.set({
          committed: loaded,
          draft: {
            algorithm: loaded.algorithm,
            activation: loaded.activation,
          },
          isOpen: false,
        })
      }
    })
    .catch((error) => {
      console.warn('Failed to load settings:', error)
    })

  // Auto-save the settings when they change. `subscribe` would also save the defaults right away,
  // over the stored settings.
  store.listen((settings) => {
    saveSettingsToStorage(settings).catch((error) => {
      console.warn('Failed to save settings:', error)
    })
  })

  return [store, loadedPromise]
}
