/** How things of the hud move, in milliseconds. */

/** How long the lines of the board take to their new places, and all of the hud to go away. */
export const GLIDE_MS = 600
/** How long new lines take to appear. */
export const APPEAR_MS = 400

/** How far something is that starts quickly and stops softly: `ease` of CSS, as for all that moves on the page. */
function ease(share: number): number {
  if (share >= 1) return 1
  let [low, high] = [0, 1]
  for (let i = 0; i < 20; i++) {
    const s = (low + high) / 2
    if (0.75 * s * (1 - s) + s ** 3 < share) low = s
    else high = s
  }
  return 0.3 * low * (1 - low) ** 2 + 3 * low ** 2 * (1 - low) + low ** 3
}

/** How far something is that takes so long, from 0 to 1. */
export const after = (since: number, duration: number): number =>
  ease(since / duration)
