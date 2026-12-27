import {
  createEnvironment,
  createWasmRunner,
  setAcceleratedRunner,
} from '@heygrady/hexagonoids-environment'
import { serveWorker } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

// Load the Rust/WASM simulation backend in this worker; gracefully falls back to TypeScript if unavailable.
void fetch('/wasm/hexagonoids_wasm.wasm')
  .then((response) => (response.ok ? response.arrayBuffer() : null))
  .then((bytes) => (bytes !== null ? createWasmRunner(bytes) : null))
  .then((runner) => {
    if (runner !== null) setAcceleratedRunner(runner)
  })
  .catch(() => {
    // Keep TypeScript fallback
  })

serveWorker({ algorithms: Object.values(algorithms), createEnvironment })
