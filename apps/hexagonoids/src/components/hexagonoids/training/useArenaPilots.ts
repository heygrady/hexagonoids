import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal, flush } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { onTick } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { gameWithPilots } from '../menu/screenState'
import type { PopulationChoice } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { type ArenaPilots, createArenaPilots, goalsOf } from './arenaPilots'
import { type FleetProgress, type Progress, together } from './fleet'
import { clearPopulations } from './savedPopulations'

const [fleetProgress, setFleetProgress] = createSignal<FleetProgress>({})

/** How many generations the pilots for each goal have had by now. */
export const generationsByGoal = (): Record<string, number> =>
  Object.fromEntries(
    Object.entries(fleetProgress()).map(([goal, { generations }]) => [
      goal,
      generations,
    ])
  )

/** How far the pilots are, for so many opponents. Undefined without any. */
export const arenaProgress = (opponents: number): Progress | undefined =>
  together(fleetProgress(), goalsOf(opponents))

const [clearing, setClearing] = createSignal(false)
/** Resolves when the last pilots have learned and saved all they will. */
let ended = Promise.resolve()

/**
 * The pilots of the arena or of the overseer's world, while the player is there. They learn while their ships are away.
 * Returns what picks a network for the next ship of an opponent.
 */
export function useArenaPilots(): (
  playerId: string
) => StaticExecutor | undefined {
  const engine = useEngine()
  const { screen, paused, gameNumber } = useGameScreen()
  const { settings } = useSettings()
  let pilots: ArenaPilots | undefined

  const begin = (population: PopulationChoice) => {
    pilots = createArenaPilots(population, setFleetProgress)
  }
  const end = () => {
    ended = pilots?.end() ?? ended
    pilots = undefined
  }

  /** Nobody for a player who is alone. The overseer always watches over the populations that go on from visit to visit. */
  const population = createMemo(() => {
    const game = gameWithPilots(screen())
    if (game === null || clearing()) return undefined
    if (game === 'overseer') return 'current'
    const { opponents, population } = settings()
    return opponents === 0 ? undefined : population
  })
  createEffect(population, (choice) => {
    if (choice === undefined) return undefined
    begin(choice)
    return () => {
      end()
      setFleetProgress({})
    }
  })

  /** The number of the game that fresh pilots are in, with all of its rounds. Each game gets its own. */
  const freshGame = createMemo(() =>
    population() === 'fresh' && screen().phase !== 'title'
      ? gameNumber()
      : undefined
  )
  createEffect(freshGame, (game, last) => {
    if (last !== undefined && pilots !== undefined) {
      // At once, so that the workers are warm for the next game. How far these came stays on the screen until then.
      end()
      begin('fresh')
    }
    if (game !== undefined) setFleetProgress({})
  })

  const isAlive = createMemo(() => screen().phase !== 'title' && !paused())
  createEffect(isAlive, (isIt) => (isIt ? () => pilots?.rest() : undefined))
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
