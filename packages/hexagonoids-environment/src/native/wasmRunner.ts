import type { GameMetrics, Hit } from '../evaluation/flightRecorder.js'
import type {
  AcceleratedArenaRunner,
  FlyTogetherAcceleratedResult,
  PackedPhenotype,
} from './packedPhenotype.js'

interface WasmMemory {
  readonly buffer: ArrayBuffer
}

interface WasmInstance {
  readonly exports: Record<string, unknown>
}

type WasmModule = object

interface WasmRuntime {
  Module: new (bytes: Uint8Array | ArrayBuffer) => WasmModule
  Instance: new (
    mod: WasmModule,
    imports?: Record<string, Record<string, unknown>>
  ) => WasmInstance
  instantiate(
    source: Uint8Array | ArrayBuffer | WasmModule,
    imports?: Record<string, Record<string, unknown>>
  ): Promise<WasmInstance | { instance: WasmInstance }>
}

const DEFAULT_HOST_IMPORTS = {
  env: {
    host_is_rock_on_screen: () => 0,
    host_get_regen_pos: () => 0,
    host_verify_collision: () => 1,
  },
}

function getWebAssembly(): WasmRuntime {
  return (globalThis as unknown as { WebAssembly: WasmRuntime }).WebAssembly
}

interface WasmExports {
  memory: WasmMemory
  wasm_alloc(len: number, align: number): number
  wasm_dealloc(ptr: number, len: number, align: number): void
  result_buf_ptr(): number
  result_buf_len(): number
  fly_together_wasm(
    networksPtr: number,
    networksLen: number,
    flights: number,
    seedPtr: number,
    seedLen: number,
    worldRadius: number,
    seats: number,
    maxTicks: number,
    dtMs: number,
    startSpeed: number,
    recordCloseCalls: number,
    aimMode: number,
    globeRocks: number,
    burstFuel: number
  ): void
  parity_probe_wasm(
    seedPtr: number,
    seedLen: number,
    worldRadius: number,
    keysPtr: number,
    steps: number,
    dtMs: number
  ): void
}

const textEncoder = new TextEncoder()

function encodePhenotypes(phenotypes: readonly PackedPhenotype[]): Uint8Array {
  let totalBytes = 4
  for (const p of phenotypes) {
    const recLen = Math.min(
      p.recurrentFrom?.length ?? 0,
      p.recurrentTo?.length ?? 0,
      p.recurrentWeights?.length ?? 0
    )
    totalBytes += 24 // 6 x 4-byte header fields
    totalBytes += p.inputs.length * 4
    totalBytes += p.outputs.length * 4
    totalBytes += p.actionTypes.length
    totalBytes = (totalBytes + 3) & ~3
    totalBytes += p.actionNodeOrFrom.length * 4
    totalBytes += p.actionToOrActivation.length * 4
    totalBytes = (totalBytes + 7) & ~7
    totalBytes += p.actionValue.length * 8
    if (recLen > 0) {
      totalBytes += recLen * 4
      totalBytes += recLen * 4
      totalBytes = (totalBytes + 7) & ~7
      totalBytes += recLen * 8
    }
  }

  const buf = new ArrayBuffer(totalBytes)
  const view = new DataView(buf)
  const u8 = new Uint8Array(buf)
  let off = 0

  view.setUint32(off, phenotypes.length, true)
  off += 4

  for (const p of phenotypes) {
    const recLen = Math.min(
      p.recurrentFrom?.length ?? 0,
      p.recurrentTo?.length ?? 0,
      p.recurrentWeights?.length ?? 0
    )
    view.setUint32(off, p.nodeCount, true)
    off += 4
    view.setUint32(off, p.inputs.length, true)
    off += 4
    view.setUint32(off, p.outputs.length, true)
    off += 4
    view.setUint32(off, p.actionTypes.length, true)
    off += 4
    view.setInt32(off, p.outputActivation, true)
    off += 4
    view.setUint32(off, recLen, true)
    off += 4

    for (let i = 0; i < p.inputs.length; i++) {
      view.setInt32(off, p.inputs[i] ?? 0, true)
      off += 4
    }
    for (let i = 0; i < p.outputs.length; i++) {
      view.setInt32(off, p.outputs[i] ?? 0, true)
      off += 4
    }
    u8.set(p.actionTypes, off)
    off += p.actionTypes.length
    off = (off + 3) & ~3

    for (let i = 0; i < p.actionNodeOrFrom.length; i++) {
      view.setInt32(off, p.actionNodeOrFrom[i] ?? 0, true)
      off += 4
    }
    for (let i = 0; i < p.actionToOrActivation.length; i++) {
      view.setInt32(off, p.actionToOrActivation[i] ?? 0, true)
      off += 4
    }
    off = (off + 7) & ~7

    for (let i = 0; i < p.actionValue.length; i++) {
      view.setFloat64(off, p.actionValue[i] ?? 0, true)
      off += 8
    }

    if (recLen > 0) {
      for (let i = 0; i < recLen; i++) {
        view.setInt32(off, p.recurrentFrom?.[i] ?? 0, true)
        off += 4
      }
      for (let i = 0; i < recLen; i++) {
        view.setInt32(off, p.recurrentTo?.[i] ?? 0, true)
        off += 4
      }
      off = (off + 7) & ~7
      for (let i = 0; i < recLen; i++) {
        view.setFloat64(off, p.recurrentWeights?.[i] ?? 0, true)
        off += 8
      }
    }
  }

  return u8
}

function decodeResult(buf: Float64Array): FlyTogetherAcceleratedResult {
  let off = 0
  const pilotCount = buf[off++] ?? 0
  const metrics: GameMetrics[][] = new Array(pilotCount)
  const closeCallShares: Array<number | null> = new Array(pilotCount)
  const aimShares: Array<number | null> = new Array(pilotCount)

  for (let p = 0; p < pilotCount; p++) {
    const share = buf[off++] ?? Number.NaN
    closeCallShares[p] = Number.isNaN(share) ? null : share
    const aimShare = buf[off++] ?? Number.NaN
    aimShares[p] = Number.isNaN(aimShare) ? null : aimShare
    const flightCount = buf[off++] ?? 0
    const flights: GameMetrics[] = new Array(flightCount)
    for (let f = 0; f < flightCount; f++) {
      const score = buf[off++] ?? 0
      const deaths = buf[off++] ?? 0
      const shotsFired = buf[off++] ?? 0
      const distanceTraveled = buf[off++] ?? 0
      const timeAlive = buf[off++] ?? 0
      const elapsedTicks = buf[off++] ?? 0
      const aliveFrames = buf[off++] ?? 0
      const timeMoving = buf[off++] ?? 0
      const thrustFrames = buf[off++] ?? 0
      const fireFrames = buf[off++] ?? 0
      const leftFrames = buf[off++] ?? 0
      const rightFrames = buf[off++] ?? 0
      const hitCount = buf[off++] ?? 0
      const hits: Hit[] = new Array(hitCount)
      for (let h = 0; h < hitCount; h++) {
        const isShip = (buf[off++] ?? 0) !== 0
        const points = buf[off++] ?? 0
        const speed = buf[off++] ?? 0
        hits[h] = { what: isShip ? 'ship' : 'rock', points, speed }
      }
      flights[f] = {
        score,
        deaths,
        shotsFired,
        hits,
        distanceTraveled,
        timeAlive,
        elapsedTicks,
        aliveFrames,
        timeMoving,
        thrustFrames,
        fireFrames,
        leftFrames,
        rightFrames,
      }
    }
    metrics[p] = flights
  }

  return { metrics, closeCallShares, aimShares }
}

function createWasmRunnerFromInstance(
  instance: WasmInstance
): AcceleratedArenaRunner {
  const wasm = instance.exports as unknown as WasmExports

  return {
    kind: 'wasm',

    flyTogether(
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
    ): FlyTogetherAcceleratedResult {
      const netBytes = encodePhenotypes(phenotypes)
      const seedBytes = textEncoder.encode(seed)
      const netPtr = wasm.wasm_alloc(netBytes.length, 8)
      const seedPtr = wasm.wasm_alloc(seedBytes.length, 1)
      try {
        const mem = wasm.memory.buffer
        new Uint8Array(mem, netPtr, netBytes.length).set(netBytes)
        new Uint8Array(mem, seedPtr, seedBytes.length).set(seedBytes)

        wasm.fly_together_wasm(
          netPtr,
          netBytes.length,
          flights,
          seedPtr,
          seedBytes.length,
          worldRadius,
          seats,
          maxTicks,
          dtMs,
          startSpeed,
          recordCloseCalls ? 1 : 0,
          aimMode,
          globeRocks ?? -1,
          burstFuel
        )

        const ptr = wasm.result_buf_ptr()
        const len = wasm.result_buf_len()
        const view = new Float64Array(wasm.memory.buffer, ptr, len)
        return decodeResult(view)
      } finally {
        wasm.wasm_dealloc(netPtr, netBytes.length, 8)
        wasm.wasm_dealloc(seedPtr, seedBytes.length, 1)
      }
    },

    parityProbe(seed, worldRadius, keys, dtMs): Float64Array {
      const seedBytes = textEncoder.encode(seed)
      const seedPtr = wasm.wasm_alloc(seedBytes.length, 1)
      const keysPtr = wasm.wasm_alloc(Math.max(1, keys.length), 1)
      try {
        const mem = wasm.memory.buffer
        new Uint8Array(mem, seedPtr, seedBytes.length).set(seedBytes)
        if (keys.length > 0) {
          new Uint8Array(mem, keysPtr, keys.length).set(keys)
        }
        wasm.parity_probe_wasm(
          seedPtr,
          seedBytes.length,
          worldRadius,
          keysPtr,
          keys.length,
          dtMs
        )
        const ptr = wasm.result_buf_ptr()
        const len = wasm.result_buf_len()
        return new Float64Array(wasm.memory.buffer, ptr, len).slice()
      } finally {
        wasm.wasm_dealloc(seedPtr, seedBytes.length, 1)
        wasm.wasm_dealloc(keysPtr, Math.max(1, keys.length), 1)
      }
    },
  }
}

export function createWasmRunnerSync(
  source: Uint8Array | ArrayBuffer | WasmModule
): AcceleratedArenaRunner {
  const WA = getWebAssembly()
  const mod =
    source instanceof Uint8Array || source instanceof ArrayBuffer
      ? new WA.Module(source)
      : source
  return createWasmRunnerFromInstance(
    new WA.Instance(mod, DEFAULT_HOST_IMPORTS)
  )
}

export async function createWasmRunner(
  source: Uint8Array | ArrayBuffer | WasmModule
): Promise<AcceleratedArenaRunner> {
  const WA = getWebAssembly()
  const res = await WA.instantiate(source, DEFAULT_HOST_IMPORTS)
  const instance = 'instance' in res ? res.instance : res
  return createWasmRunnerFromInstance(instance)
}
