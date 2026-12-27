import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal, flush } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { onTick } from '../engine/FrameProvider'
import { clearLeague } from '../league/league'
import { useGameScreen } from '../menu/GameScreenProvider'
import { gameWithPilots, isStartScreen } from '../menu/screenState'
import type { PopulationChoice } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { type ArenaPilots, createArenaPilots } from './arenaPilots'
import { type FleetProgress, type Progress, together } from './fleet'
import {
  crewsIn,
  crewsOf,
  type GamePlan,
  nextCrews,
  type PopulationId,
} from './populations'
import { clearWorlds } from './savedPopulations'

const [fleetProgress, setFleetProgress] = createSignal<FleetProgress>({})

/** How many generations the pilots of each population have had by now. */
export const generationsByCrew = (): Record<string, number> =>
  Object.fromEntries(
    Object.entries(fleetProgress()).map(([id, { generations }]) => [
      id,
      generations,
    ])
  )

/**
 * How far the pilots are that the screen is about: those in the game that is on, or in the next one while the player sets it
 * up. Undefined without any.
 */
export function useProgress(): () => Progress | undefined {
  const { state } = useEngine()
  const { screen, worldOfGame } = useGameScreen()
  const { settings } = useSettings()

  const crews = (): readonly PopulationId[] => {
    const game = gameWithPilots(screen())
    if (game === null) return []
    const world = worldOfGame(game)
    if (!isStartScreen(screen().sub)) return crewsIn(state)
    // On any other world they are all from there.
    if (game === 'campaign')
      return crewsOf({ game: 'arena', world, population: 'current' })
    const { opponents, population, ships } = settings()
    return game === 'overseer'
      ? nextCrews({ game, world, population: 'current' }, Number(ships))
      : nextCrews({ game: 'arena', world, population }, opponents)
  }
  return () => together(fleetProgress(), crews())
}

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
  const { screen, paused, gameNumber, worldOfGame } = useGameScreen()
  const { settings } = useSettings()
  let pilots: ArenaPilots | undefined
  let crews: readonly PopulationId[] = []

  const begin = (choice: PopulationChoice) => {
    pilots = createArenaPilots(choice, setFleetProgress)
    return pilots
  }
  const end = () => {
    ended = pilots?.end() ?? ended
    pilots = undefined
  }

  const game = createMemo(() => (clearing() ? null : gameWithPilots(screen())))
  /** Nobody for a player who is alone. The overseer and the campaign always have the populations that go on from visit to visit. */
  const population = createMemo(() => {
    if (game() === null) return undefined
    if (game() !== 'arena') return 'current'
    const { opponents, population } = settings()
    return opponents === 0 ? undefined : population
  })
  createEffect(
    () => ({ choice: population(), game: game() }),
    ({ choice }) => {
      if (choice === undefined) return undefined
      begin(choice)
      return () => {
        end()
        setFleetProgress({})
      }
    }
  )
  /** The player can fly to another world, and the workers go along. */
  const plan = (): GamePlan | undefined => {
    const [now, choice] = [game(), population()]
    if (now === null || choice === undefined) return undefined
    const mode = now === 'overseer' ? now : 'arena'
    return { game: mode, world: worldOfGame(now), population: choice }
  }
  createEffect(plan, (next) => {
    if (next === undefined) return
    crews = crewsOf(next)
    pilots?.enter(crews)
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
      begin('fresh').enter(crews)
    }
    if (game !== undefined) setFleetProgress({})
  })

  const isAlive = createMemo(() => screen().phase !== 'title' && !paused())
  createEffect(isAlive, (isIt) => (isIt ? () => pilots?.rest() : undefined))
  onTick(() => pilots?.look(engine.state))

  return (playerId) => {
    const player = engine.state.players.get(playerId)
    return player && pilots?.pick(player)
  }
}

/**
 * Forgets the pilots of all worlds, also the saved ones and the heroes, and their places in the league. Those of Home stay, and
 * the worlds begin again with copies of them.
 */
export async function clearPilots(): Promise<void> {
  setClearing(true)
  flush()
  await ended
  await clearWorlds()
  clearLeague()
  setClearing(false)
}
