import {
  createEnvironment,
  createWasmRunner,
  setAcceleratedRunner,
} from '@heygrady/hexagonoids-environment'
import { serveWorker } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

// Buffer any messages until Rust/WASM is loaded; fail loudly instead of silently falling back to JS.
const queued: MessageEvent[] = []
const buffer = (event: MessageEvent) => {
  queued.push(event)
}
self.addEventListener('message', buffer)

async function start() {
  const response = await fetch('/wasm/hexagonoids_wasm.wasm')
  if (!response.ok) {
    throw new Error(
      `Failed to load /wasm/hexagonoids_wasm.wasm (${response.status} ${response.statusText})`
    )
  }
  setAcceleratedRunner(await createWasmRunner(await response.arrayBuffer()))
  self.removeEventListener('message', buffer)
  serveWorker({ algorithms: Object.values(algorithms), createEnvironment })
  for (const event of queued) {
    self.dispatchEvent(new MessageEvent('message', { data: event.data }))
  }
}

start().catch((error: unknown) => {
  setTimeout(() => {
    throw error
  })
})
