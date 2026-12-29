import { Activation } from '@neat-evolution/core'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

export const SUPPORTED_ALGORITHMS = Object.keys(algorithms) as AlgorithmName[]

/** Method used by training and Observe mode when none is chosen. */
export const DEFAULT_TRAINING_METHOD: AlgorithmName = 'CPPN'

/** Each button is pressed above 0.5, and several can be down at once. So each output is from 0 to 1. */
const buttons = Activation.Sigmoid

type Point = [x: number, y: number]

/**
 * 2D ship-centric substrate coordinates in normalized [-1, 1] space for indirect encodings
 * (HyperNEAT, ES-HyperNEAT, DES-HyperNEAT). Each sensor kind sits on its own row; the 8 radial
 * sectors span left-behind (-0.875) through ahead (0) to right-behind (+0.875).
 *
 * Input y coordinates are scaled by 0.75 so they never collide with the output plane's [0, ±1]
 * in single-plane ES-HyperNEAT (minimum separation 0.15 >= 0.02).
 */
const HEXAGONOIDS_INPUTS: Point[] = (() => {
  const sectors = Array.from({ length: 8 }, (_, d) => (d - 3.5) / 4)
  const row = (y: number): Point[] => sectors.map((x) => [x, y * 0.75])
  return [
    [0, -1 * 0.75], // speed right
    [0, -0.8 * 0.75], // speed ahead
    ...row(-0.6), // 8 rock sectors
    ...row(0.2), // 8 ship sectors
    ...row(-0.2), // 8 danger sectors
    [0, 0.4 * 0.75], // rock: turn
    [0, 0.6 * 0.75], // rock: on target
    [0, 0.8 * 0.75], // ship: turn
    [0, 1.0 * 0.75], // ship: on target
    [0.5, -1 * 0.75], // burst reserve
  ]
})()

/** Thrust ahead, fire behind, left and right symmetrically on the sides. */
const HEXAGONOIDS_OUTPUTS: Point[] = [
  [0, 1], // thrust
  [0, -1], // fire
  [-1, 0], // left
  [1, 0], // right
]

/** Grouped substrate planes for DES-HyperNEAT: ship state (speed + burst), rocks, ships, danger, sights. */
const HEXAGONOIDS_INPUT_GROUPS: Point[][] = [
  [...HEXAGONOIDS_INPUTS.slice(0, 2), ...HEXAGONOIDS_INPUTS.slice(30, 31)],
  HEXAGONOIDS_INPUTS.slice(2, 10),
  HEXAGONOIDS_INPUTS.slice(10, 18),
  HEXAGONOIDS_INPUTS.slice(18, 26),
  HEXAGONOIDS_INPUTS.slice(26, 30),
]

function substrateOptions(method: AlgorithmName) {
  if (method === 'HyperNEAT' || method === 'ES-HyperNEAT') {
    return {
      inputConfig: HEXAGONOIDS_INPUTS,
      outputConfig: HEXAGONOIDS_OUTPUTS,
    }
  }
  if (method === 'DES-HyperNEAT') {
    return {
      inputConfig: HEXAGONOIDS_INPUT_GROUPS,
      outputConfig: [HEXAGONOIDS_OUTPUTS],
    }
  }
  return {}
}

/** What a session has to know about a method. Everything else is the library's default. */
export const algorithmSettings = (method: AlgorithmName) => ({
  algorithm: algorithms[method],
  genomeOptions: {
    ...(method === 'CPPN'
      ? { standaloneOutputActivation: buttons }
      : { outputActivation: buttons }),
    ...substrateOptions(method),
  },
})
