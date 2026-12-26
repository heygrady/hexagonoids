import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal, flush } from 'solid-js'

import { useGameScreen } from '../menu/GameScreenProvider'
import { isInArena } from '../menu/screenState'
import { createFleet } from './fleet'
import { clearPopulations } from './savedPopulations'
import { trainArenaPilots } from './trainArenaPilots'

/** The heroes stay until the page closes, or until the player clears them. */
let fleet = createFleet()

export interface ArenaProgress {
  /** How many generations the populations have evolved, all together. */
  generations: number
  /** How good the heroes are, as a z-score: see `strength` in `fleet.ts`. */
  strength: number
}

const [progress, setProgress] = createSignal<ArenaProgress>()
/** How far the pilots are. Undefined until each population has a champion, or both numbers would jump. */
export const arenaProgress = progress

const [clearing, setClearing] = createSignal(false)
/** Resolves when the last training has ended. Until then it can still save. */
let ended = Promise.resolve()

/**
 * Pilots learn while the player is in the arena, also in a pause and between two games. They go on from the last visit.
 * Returns what picks one of them.
 */
export function useArenaPilots(): () => StaticExecutor | undefined {
  const { screen } = useGameScreen()
  const learning = createMemo(() => isInArena(screen()) && !clearing())
  createEffect(learning, (isLearning) => {
    if (!isLearning) return undefined
    const end = trainArenaPilots((goal, champion) => {
      fleet.add(goal, champion)
      const strength = fleet.strength()
      if (strength === undefined) return
      setProgress({ generations: fleet.generations(), strength })
    })
    return () => {
      ended = end()
    }
  })
  return () => fleet.pick()
}

/** Forgets all pilots, also the saved ones. In the arena, new ones begin to learn at once. */
export async function clearPilots(): Promise<void> {
  setClearing(true)
  flush()
  await ended
  await clearPopulations()
  fleet = createFleet()
  setProgress(undefined)
  setClearing(false)
}
