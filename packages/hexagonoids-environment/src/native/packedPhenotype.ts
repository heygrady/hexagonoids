import type { PackedPhenotype } from '@neat-evolution/executor'

import type { GameMetrics } from '../evaluation/flightRecorder.js'

export type { PackedPhenotype }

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
