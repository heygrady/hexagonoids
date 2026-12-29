import type {
  AcceleratedArenaRunner,
  FlyTogetherAcceleratedResult,
  PackedPhenotype,
} from './packedPhenotype.js'
import { createWasmRunnerSync } from './wasmRunner.js'

interface NativeAddon {
  flyTogetherNative(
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
  flyTogetherBatchNative(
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
}

let activeRunner: AcceleratedArenaRunner | null = null
let autoInitAttempted = false

export function setAcceleratedRunner(
  runner: AcceleratedArenaRunner | null
): void {
  activeRunner = runner
  autoInitAttempted = true
}

export function getAcceleratedRunner(): AcceleratedArenaRunner | null {
  if (activeRunner !== null || autoInitAttempted) return activeRunner
  autoInitAttempted = true
  // Safe lazy auto-init in Node.js only (never runs in browser bundles)
  if (
    typeof process !== 'undefined' &&
    typeof process.versions?.node === 'string'
  ) {
    tryAutoLoadNodeRunner('auto')
  }
  return activeRunner
}

/**
 * Load the fastest available Node backend (`napi` -> `wasm` -> `null` JS fallback).
 * Works cleanly even when Rust is not installed or artifacts are absent.
 */
export function tryAutoLoadNodeRunner(
  preferred: 'auto' | 'napi' | 'wasm' | 'js' = 'auto'
): AcceleratedArenaRunner | null {
  autoInitAttempted = true
  if (preferred === 'js') {
    activeRunner = null
    return null
  }
  if (
    typeof process === 'undefined' ||
    typeof process.versions?.node !== 'string'
  ) {
    return null
  }

  try {
    const getBuiltin = (
      process as unknown as { getBuiltinModule?: (id: string) => unknown }
    ).getBuiltinModule
    if (typeof getBuiltin !== 'function') return null

    const fs = getBuiltin('node:fs') as {
      existsSync: (p: string) => boolean
      readFileSync: (p: string) => Uint8Array
    }
    const path = getBuiltin('node:path') as {
      dirname: (p: string) => string
      resolve: (...parts: string[]) => string
    }
    const url = getBuiltin('node:url') as {
      fileURLToPath: (u: string) => string
    }
    const mod = getBuiltin('node:module') as {
      createRequire: (u: string) => (id: string) => unknown
    }

    let dir = path.dirname(url.fileURLToPath(import.meta.url))
    let root = dir
    for (let i = 0; i < 6; i++) {
      if (fs.existsSync(path.resolve(dir, 'Cargo.toml'))) {
        root = dir
        break
      }
      const parent = path.dirname(dir)
      if (parent === dir) break
      dir = parent
    }

    if (preferred === 'auto' || preferred === 'napi') {
      const napiPath = path.resolve(
        root,
        'target/release/hexagonoids_napi.node'
      )
      if (fs.existsSync(napiPath)) {
        try {
          const req = mod.createRequire(import.meta.url)
          const addon = req(napiPath) as NativeAddon
          activeRunner = {
            kind: 'napi',
            flyTogether: (
              phenotypes,
              flights,
              seed,
              worldRadius,
              seats,
              maxTicks,
              dtMs,
              startSpeed,
              recordCloseCalls,
              aimMode = 0,
              globeRocks,
              burstFuel = 0
            ) =>
              addon.flyTogetherNative(
                phenotypes,
                flights,
                seed,
                worldRadius,
                seats,
                maxTicks,
                dtMs,
                startSpeed,
                recordCloseCalls,
                aimMode,
                globeRocks,
                burstFuel
              ),
            flyTogetherBatch: (
              groups,
              flights,
              seeds,
              worldRadius,
              seats,
              maxTicks,
              dtMs,
              startSpeed,
              recordCloseCalls,
              aimMode = 0,
              globeRocks,
              burstFuel = 0
            ) =>
              addon.flyTogetherBatchNative(
                groups,
                flights,
                seeds,
                worldRadius,
                seats,
                maxTicks,
                dtMs,
                startSpeed,
                recordCloseCalls,
                aimMode,
                globeRocks,
                burstFuel
              ),
          }
          return activeRunner
        } catch {
          // Fall through to WASM
        }
      }
    }

    if (preferred === 'auto' || preferred === 'wasm') {
      const candidates = [
        path.resolve(
          root,
          'target/wasm32-unknown-unknown/release/hexagonoids_wasm.wasm'
        ),
        path.resolve(
          path.dirname(url.fileURLToPath(import.meta.url)),
          '../wasm/hexagonoids_wasm.wasm'
        ),
      ]
      for (const wasmPath of candidates) {
        if (fs.existsSync(wasmPath)) {
          try {
            activeRunner = createWasmRunnerSync(fs.readFileSync(wasmPath))
            return activeRunner
          } catch {
            // Try next candidate
          }
        }
      }
    }
  } catch {
    // Graceful JS fallback
  }

  return null
}
