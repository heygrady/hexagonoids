import type { SavedTraining } from '@heygrady/tictactoe-demo'
import type { Activation } from '@neat-evolution/core'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'
import { del, get, set } from 'idb-keyval'

const POPULATION_STORAGE_PREFIX = 'tictactoe-population'
const POPULATION_METADATA_KEY = 'tictactoe-population-metadata'

/**
 * Metadata for a stored population.
 */
interface PopulationMetadata {
  algorithm: AlgorithmName
  activation: Activation
  timestamp: number
}

/**
 * Generate storage key for a specific algorithm/activation combo.
 * @param {AlgorithmName} algorithm - The algorithm
 * @param {Activation} activation - The activation function
 * @returns {string} Storage key like 'tictactoe-population-NEAT-GELU'
 */
const getPopulationStorageKey = (
  algorithm: AlgorithmName,
  activation: Activation
): string => {
  return `${POPULATION_STORAGE_PREFIX}-${algorithm}-${activation}`
}

/**
 * Load metadata for all stored populations.
 * @returns {Promise<PopulationMetadata[]>} Array of metadata objects
 */
const loadPopulationMetadata = async (): Promise<PopulationMetadata[]> => {
  try {
    const stored = await get<PopulationMetadata[]>(POPULATION_METADATA_KEY)
    return stored ?? []
  } catch (error) {
    console.warn('Failed to load population metadata from IndexedDB:', error)
    return []
  }
}

/**
 * Save metadata for all stored populations.
 * @param {PopulationMetadata[]} metadata - Array of metadata objects
 */
const savePopulationMetadata = async (
  metadata: PopulationMetadata[]
): Promise<void> => {
  try {
    await set(POPULATION_METADATA_KEY, metadata)
  } catch (error) {
    console.warn('Failed to save population metadata to IndexedDB:', error)
  }
}

/**
 * Save a population to IndexedDB.
 * @param {AlgorithmName} algorithm - The algorithm
 * @param {Activation} activation - The activation function
 * @param {SavedTraining} training - The training to go on from
 */
export const savePopulationToStorage = async (
  algorithm: AlgorithmName,
  activation: Activation,
  training: SavedTraining | undefined
): Promise<void> => {
  try {
    await set(getPopulationStorageKey(algorithm, activation), training)

    const metadata = await loadPopulationMetadata()
    const others = metadata.filter(
      (m) => !(m.algorithm === algorithm && m.activation === activation)
    )
    await savePopulationMetadata([
      ...others,
      { algorithm, activation, timestamp: Date.now() },
    ])
  } catch (error) {
    console.warn('Failed to save population to IndexedDB:', error)
  }
}

/**
 * Load a population from IndexedDB for a specific algorithm/activation combo.
 * @param {AlgorithmName} algorithm - The algorithm
 * @param {Activation} activation - The activation function
 * @returns {Promise<unknown>} What was stored. An earlier version may have stored something else, so
 * the training checks it.
 */
export const loadPopulationFromStorage = async (
  algorithm: AlgorithmName,
  activation: Activation
): Promise<unknown> => {
  try {
    return await get(getPopulationStorageKey(algorithm, activation))
  } catch (error) {
    console.warn('Failed to load population from IndexedDB:', error)
    return undefined
  }
}

/**
 * Prune old populations to maintain a maximum count.
 * Removes oldest populations first (by timestamp).
 * @param {number} [keepCount] - Maximum number of populations to retain (default: 5)
 */
export const pruneOldPopulations = async (
  keepCount: number = 5
): Promise<void> => {
  try {
    const metadata = await loadPopulationMetadata()

    if (metadata.length <= keepCount) {
      return // Nothing to prune
    }

    // Sort by timestamp (oldest first)
    const sorted = [...metadata].sort((a, b) => a.timestamp - b.timestamp)

    // Determine how many to remove
    const toRemove = sorted.slice(0, metadata.length - keepCount)

    // Remove old populations
    for (const m of toRemove) {
      const key = getPopulationStorageKey(m.algorithm, m.activation)
      await del(key)
    }

    // Update metadata to only keep retained populations
    const retained = sorted.slice(metadata.length - keepCount)
    await savePopulationMetadata(retained)
  } catch (error) {
    console.warn('Failed to prune old populations:', error)
  }
}

/**
 * Clear a specific population from IndexedDB.
 * @param {AlgorithmName} algorithm - The algorithm
 * @param {Activation} activation - The activation function
 */
export const clearPopulationFromStorage = async (
  algorithm: AlgorithmName,
  activation: Activation
): Promise<void> => {
  try {
    const key = getPopulationStorageKey(algorithm, activation)
    await del(key)

    // Update metadata
    const metadata = await loadPopulationMetadata()
    const filtered = metadata.filter(
      (m) => !(m.algorithm === algorithm && m.activation === activation)
    )
    await savePopulationMetadata(filtered)
  } catch (error) {
    console.warn('Failed to clear population from IndexedDB:', error)
  }
}
