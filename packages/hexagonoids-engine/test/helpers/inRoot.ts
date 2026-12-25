import { createRoot } from 'solid-js'
import { onTestFinished } from 'vite-plus/test'

/**
 * Create something that Solid has to own, such as an engine or a memo. It is
 * disposed after the test. Change the game outside: Solid does not allow a write
 * where things are created.
 */
export function inRoot<T>(create: () => T): T {
  return createRoot((dispose) => {
    onTestFinished(dispose)
    return create()
  })
}
