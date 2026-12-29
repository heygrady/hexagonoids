import {
  createEnvironment,
  createWasmRunner,
  setAcceleratedRunner,
  setWasmSimulationRuntime,
  WasmGameRuntime,
} from '@heygrady/hexagonoids-environment'
import { serveWorker } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

// Load Rust/WASM before calling serveWorker (which signals handler.ready()); fail loudly on error.
async function start() {
  const response = await fetch('/wasm/hexagonoids_wasm.wasm')
  if (!response.ok) {
    throw new Error(
      `Failed to load /wasm/hexagonoids_wasm.wasm (${response.status} ${response.statusText})`
    )
  }
  const wasmBytes = await response.arrayBuffer()
  setAcceleratedRunner(await createWasmRunner(wasmBytes))
  setWasmSimulationRuntime(await WasmGameRuntime.create(wasmBytes))
  serveWorker({ algorithms: Object.values(algorithms), createEnvironment })
}

start().catch((error: unknown) => {
  setTimeout(() => {
    throw error
  })
})
