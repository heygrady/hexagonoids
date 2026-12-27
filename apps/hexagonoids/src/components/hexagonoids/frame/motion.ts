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

/** A value on its way to a goal, and how fast it changes in a second. */
export interface Gliding {
  value: number
  speed: number
}

/** Move a value like a weight on a spring that never swings past its goal. It sets off softly, and arrives softly. */
export function glide(
  gliding: Gliding,
  goal: number,
  stiffness: number,
  milliseconds: number
): void {
  const seconds = milliseconds / 1000
  const left = gliding.value - goal
  const push = gliding.speed + stiffness * left
  const fade = Math.exp(-stiffness * seconds)
  gliding.value = goal + (left + push * seconds) * fade
  gliding.speed = (gliding.speed - stiffness * push * seconds) * fade
}
