import type { PackedPhenotype as BasePackedPhenotype } from '@neat-evolution/executor'

import type { GameMetrics } from '../evaluation/flightRecorder.js'

/**
 * Extends `@neat-evolution/executor`'s `PackedPhenotype` with optional 1-tick recurrent edge arrays.
 * When omitted or empty, execution is strictly feedforward with zero overhead.
 */
export interface PackedPhenotype extends BasePackedPhenotype {
  readonly recurrentFrom?: Int32Array | undefined
  readonly recurrentTo?: Int32Array | undefined
  readonly recurrentWeights?: Float64Array | undefined
}

export interface FlyTogetherAcceleratedResult {
  metrics: GameMetrics[][]
  closeCallShares: Array<number | null>
  aimShares?: Array<number | null>
}

export interface AcceleratedArenaRunner {
  readonly kind: 'napi' | 'wasm'
  flyTogether(
    phenotypes: readonly PackedPhenotype[],
    flights: number,
    seed: string,
    worldRadius: number,
    seats: number,
    maxTicks: number,
    dtMs: number,
    startSpeed: number,
    recordCloseCalls: boolean,
    aimMode?: number,
    globeRocks?: number,
    burstFuel?: number
  ): FlyTogetherAcceleratedResult
  flyTogetherBatch?(
    groups: ReadonlyArray<readonly PackedPhenotype[]>,
    flights: number,
    seeds: readonly string[],
    worldRadius: number,
    seats: number,
    maxTicks: number,
    dtMs: number,
    startSpeed: number,
    recordCloseCalls: boolean,
    aimMode?: number,
    globeRocks?: number,
    burstFuel?: number
  ): FlyTogetherAcceleratedResult[]
  parityProbe?(
    seed: string,
    worldRadius: number,
    keys: Uint8Array,
    dtMs: number
  ): Float64Array
}

export function getPackedPhenotype(executor: unknown): PackedPhenotype | null {
  if (executor == null || typeof executor !== 'object') return null
  const candidate = (executor as { packedPhenotype?: unknown }).packedPhenotype
  if (
    candidate != null &&
    typeof candidate === 'object' &&
    (candidate as { version?: unknown }).version === 1
  ) {
    return candidate as PackedPhenotype
  }
  return null
}
