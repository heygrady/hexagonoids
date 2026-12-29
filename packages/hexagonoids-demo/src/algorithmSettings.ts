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
 * 2D ship-centric concentric polar ring substrate in normalized [-1, 1] space for indirect
 * encodings (HyperNEAT, ES-HyperNEAT, DES-HyperNEAT).
 *
 * - The 8 radial sectors sit on concentric rings aligned bilaterally with the output axes
 *   (left=[-1,0], right=[1,0], thrust=[0,1], fire=[0,-1]):
 *   rocks r=0.45, ships r=0.70, danger r=0.90.
 * - Aim/gun scalar inputs (rockSight, shipSight, smallRockSight, burst, threatAim) sit
 *   cleanly clustered near fire=(0,-1), separated from the radial radar rings so fire gets
 *   crisp, uncrowded aiming signals without radar leakage.
 */
const HEXAGONOIDS_INPUTS: Point[] = (() => {
  const ring = (r: number): Point[] =>
    Array.from({ length: 8 }, (_, d) => {
      const angle = ((d - 3.5) / 4) * Math.PI
      return [Math.sin(angle) * r, Math.cos(angle) * r]
    })
  return [
    [-0.12, 0.25], // 0: speed right
    [0.12, 0.25], // 1: speed ahead
    ...ring(0.45), // 2..9: 8 rock sectors
    ...ring(0.7), // 10..17: 8 ship sectors
    ...ring(0.9), // 18..25: 8 danger sectors
    [-0.08, -0.62], // 26: rock: turn
    [0.08, -0.62], // 27: rock: on target
    [-0.08, -0.74], // 28: ship: turn
    [0.08, -0.74], // 29: ship: on target
    [0, -0.92], // 30: burst reserve
    [-0.08, -0.84], // 31: small rock (fuel): turn
    [0.08, -0.84], // 32: small rock (fuel): on target
    [0, -0.52], // 33: threat aim
  ]
})()

/** 16-node bilaterally symmetric polar hidden ring for HyperNEAT. */
const HEXAGONOIDS_HIDDEN_POLAR_16: Point[] = Array.from(
  { length: 16 },
  (_, i) => {
    const angle = ((i + 0.5) / 16) * Math.PI * 2
    return [Math.sin(angle) * 0.65, Math.cos(angle) * 0.65]
  }
)

/** Thrust ahead, fire behind, left and right symmetrically on the sides. */
const HEXAGONOIDS_OUTPUTS: Point[] = [
  [0, 1], // thrust
  [0, -1], // fire
  [-1, 0], // left
  [1, 0], // right
]

/** Grouped substrate planes for DES-HyperNEAT: ship state (speed + burst), rocks, ships, danger, sights (34 inputs total). */
const HEXAGONOIDS_INPUT_GROUPS: Point[][] = [
  [...HEXAGONOIDS_INPUTS.slice(0, 2), ...HEXAGONOIDS_INPUTS.slice(30, 31)],
  HEXAGONOIDS_INPUTS.slice(2, 10),
  HEXAGONOIDS_INPUTS.slice(10, 18),
  HEXAGONOIDS_INPUTS.slice(18, 26),
  [...HEXAGONOIDS_INPUTS.slice(26, 30), ...HEXAGONOIDS_INPUTS.slice(31, 34)],
]

function substrateOptions(method: AlgorithmName) {
  if (method === 'HyperNEAT') {
    return {
      inputConfig: HEXAGONOIDS_INPUTS,
      outputConfig: HEXAGONOIDS_OUTPUTS,
      hiddenLayers: [HEXAGONOIDS_HIDDEN_POLAR_16],
      weightThreshold: 0.05,
      useLeo: true,
    }
  }
  if (method === 'ES-HyperNEAT') {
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
      ? { standaloneOutputActivation: buttons, allowRecurrentLinks: true }
      : method === 'NEAT'
        ? { outputActivation: buttons, allowRecurrentLinks: true }
        : { outputActivation: buttons }),
    ...substrateOptions(method),
  },
})
