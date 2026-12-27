import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal, flush } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { onTick } from '../engine/FrameProvider'
import { clearLeague } from '../league/league'
import { useGameScreen } from '../menu/GameScreenProvider'
import {
  type GameType,
  gameWithPilots,
  isStartScreen,
} from '../menu/screenState'
import type { PopulationChoice } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { type ArenaPilots, createArenaPilots } from './arenaPilots'
import { type FleetProgress, type Progress, together } from './fleet'
import { crewsIn, crewsOf, nextCrews, type PopulationId } from './populations'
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
  const { screen } = useGameScreen()
  const { settings } = useSettings()

  const crews = (): readonly PopulationId[] => {
    const game = gameWithPilots(screen())
    if (game === null) return []
    if (!isStartScreen(screen().sub)) return crewsIn(state)
    const { opponents, population, ships } = settings()
    const world = state.world.id
    return game === 'arena'
      ? nextCrews({ game, world, population }, opponents)
      : nextCrews({ game, world, population: 'current' }, Number(ships))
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
  const { screen, paused, gameNumber } = useGameScreen()
  const { settings } = useSettings()
  let pilots: ArenaPilots | undefined

  const begin = (choice: PopulationChoice, game: GameType) => {
    const { id: world } = engine.state.world
    const crews = crewsOf({ game, world, population: choice })
    pilots = createArenaPilots(choice, crews, setFleetProgress)
  }
  const end = () => {
    ended = pilots?.end() ?? ended
    pilots = undefined
  }

  const game = createMemo(() => (clearing() ? null : gameWithPilots(screen())))
  /** Nobody for a player who is alone. The overseer always watches over the populations that go on from visit to visit. */
  const population = createMemo(() => {
    if (game() === null) return undefined
    if (game() === 'overseer') return 'current'
    const { opponents, population } = settings()
    return opponents === 0 ? undefined : population
  })
  createEffect(
    () => ({ choice: population(), game: game() }),
    ({ choice, game }) => {
      if (choice === undefined || game === null) return undefined
      begin(choice, game)
      return () => {
        end()
        setFleetProgress({})
      }
    }
  )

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
      begin('fresh', 'arena')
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
 * Forgets the pilots of all worlds, also the saved ones and the heroes, and their places in the league. Those of Earth stay, and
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
