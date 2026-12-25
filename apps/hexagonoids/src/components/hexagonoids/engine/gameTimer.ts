/**
 * Measures game time between calls, in milliseconds.
 *
 * Use it for anything that moves on screen. Game time stands still while the
 * game is paused, and real time does not. A new game can set the clock back,
 * which counts as no time.
 */
export function createGameTimer(now: () => number): () => number {
  let last = now()
  return () => {
    const current = now()
    const passed = Math.max(0, current - last)
    last = current
    return passed
  }
}
