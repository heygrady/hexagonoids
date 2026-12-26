import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal, flush } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { onTick } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { isInArena } from '../menu/screenState'
import type { PopulationChoice } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { type ArenaPilots, createArenaPilots, goalsOf } from './arenaPilots'
import { type FleetProgress, type Progress, together } from './fleet'
import { clearPopulations } from './savedPopulations'

const [fleetProgress, setFleetProgress] = createSignal<FleetProgress>({})

/** How far the pilots of the arena are, for so many opponents. */
export const arenaProgress = (opponents: number): Progress | undefined =>
  together(fleetProgress(), goalsOf(opponents))

const [clearing, setClearing] = createSignal(false)
/** Resolves when the last pilots have learned and saved all they will. */
let ended = Promise.resolve()

/**
 * The pilots of the arena, while the player is there. They learn while their ships are away. Returns what picks a
 * network for the next ship of an opponent.
 */
export function useArenaPilots(): (
  playerId: string
) => StaticExecutor | undefined {
  const engine = useEngine()
  const { screen } = useGameScreen()
  const { settings } = useSettings()
  let pilots: ArenaPilots | undefined

  const begin = (population: PopulationChoice) => {
    pilots = createArenaPilots(population, setFleetProgress)
  }
  const end = () => {
    ended = pilots?.end() ?? ended
    pilots = undefined
  }

  const population = createMemo(() =>
    isInArena(screen()) && !clearing() ? settings().population : undefined
  )
  createEffect(population, (choice) => {
    if (choice === undefined) return undefined
    begin(choice)
    return () => {
      end()
      setFleetProgress({})
    }
  })

  /** Whether fresh pilots are in a game now. Each game gets its own. */
  const isFreshGame = createMemo(
    () => population() === 'fresh' && screen().phase !== 'title'
  )
  createEffect(isFreshGame, (isIt, was) => {
    if (isIt) setFleetProgress({})
    else if (was === true && pilots !== undefined) {
      // At once, so that the workers are warm for the next game. How far these came stays on the screen.
      end()
      begin('fresh')
    }
  })

  const isFlying = createMemo(() => screen().phase === 'playing')
  createEffect(isFlying, (isIt) => (isIt ? () => pilots?.rest() : undefined))
  onTick(() => pilots?.look(engine.state))

  return (playerId) => pilots?.pick(playerId)
}

/** Forgets all pilots, also the saved ones and the heroes. In the arena, new ones begin at once. */
export async function clearPilots(): Promise<void> {
  setClearing(true)
  flush()
  await ended
  await clearPopulations()
  setClearing(false)
}
