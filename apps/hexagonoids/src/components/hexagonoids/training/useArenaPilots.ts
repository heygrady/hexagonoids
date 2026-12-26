import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal } from 'solid-js'

import { useGameScreen } from '../menu/GameScreenProvider'
import { isInArena } from '../menu/screenState'
import { createFleet } from './fleet'
import { trainArenaPilots } from './trainArenaPilots'

/** The heroes stay until the page closes. */
const fleet = createFleet()

const [strength, setStrength] = createSignal<number>()

/** How good the heroes are, as a z-score: see `strength` in `fleet.ts`. Undefined while there are none. */
export const arenaStrength = strength

/** Pilots learn while the player is in the arena, also in a pause and between two games. Returns what picks one of them. */
export function useArenaPilots(): () => StaticExecutor | undefined {
  const { screen } = useGameScreen()
  const inArena = createMemo(() => isInArena(screen()))
  createEffect(inArena, (isOpen) =>
    isOpen
      ? trainArenaPilots((goal, champion) => {
          fleet.add(goal, champion)
          setStrength(fleet.strength())
        })
      : undefined
  )
  return fleet.pick
}
