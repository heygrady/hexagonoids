import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'

import { startPopulations } from './startPopulations'

/** Resolves when the player can see the page. */
async function untilVisible(): Promise<void> {
  while (document.hidden) {
    await new Promise((resolve) => {
      document.addEventListener('visibilitychange', resolve, { once: true })
    })
  }
}

/**
 * Trains a population for each goal, without an end, and gives the best network of each generation to `onChampion`. It
 * rests while the page is hidden. Returns what ends it, and resolves when its workers are gone.
 */
export function trainArenaPilots(
  onChampion: (goal: GoalName, champion: Champion) => void
): () => Promise<void> {
  const populations = startPopulations((name, { champion }) => {
    const goal = GOAL_NAMES.find((goal) => goal === name)
    if (goal !== undefined) onChampion(goal, champion)
  })
  let ended = false

  const train = async (goal: GoalName) => {
    while (!ended) {
      // Ends when the page is hidden, and goes on from there when it is back.
      await populations.evolve(goal)
      await untilVisible()
    }
  }
  const restWhenHidden = () => {
    if (!document.hidden) return
    for (const goal of GOAL_NAMES) {
      // It fails only when the workers are gone, and `evolve` says why.
      populations.stop(goal).catch(() => {})
    }
  }

  document.addEventListener('visibilitychange', restWhenHidden)
  Promise.all(GOAL_NAMES.map(train)).catch((error: unknown) => {
    // The game goes on with the pilots that there are.
    console.error('The pilots of the arena learn no more.', error)
  })
  return () => {
    ended = true
    document.removeEventListener('visibilitychange', restWhenHidden)
    return populations.close()
  }
}
