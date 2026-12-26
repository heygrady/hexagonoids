/** How much of the game has to be seen. */
const ENOUGH = 0.6

/** Ask to be told at each of these parts of the canvas. */
export const IN_VIEW_STEPS = Array.from({ length: 21 }, (_, i) => i / 20)

/**
 * Whether enough of the canvas can be seen to play: 60% of it. In a window that is lower than the canvas, 60% of
 * the window is enough.
 */
export function isEnoughInView({
  intersectionRatio,
  intersectionRect,
  rootBounds,
}: Pick<
  IntersectionObserverEntry,
  'intersectionRatio' | 'intersectionRect' | 'rootBounds'
>): boolean {
  if (intersectionRatio >= ENOUGH) return true
  return (
    rootBounds !== null && intersectionRect.height >= rootBounds.height * ENOUGH
  )
}
