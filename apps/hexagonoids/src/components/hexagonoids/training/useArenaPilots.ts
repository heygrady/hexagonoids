import { worldOf } from '@heygrady/hexagonoids-engine'
import type { StaticExecutor } from '@neat-evolution/executor'
import { createEffect, createMemo, createSignal, flush } from 'solid-js'

import { useEngine } from '../engine/EngineProvider'
import { onTick } from '../engine/FrameProvider'
import { clearLeague } from '../league/league'
import { useGameScreen } from '../menu/GameScreenProvider'
import { gameWithPilots, isStartScreen } from '../menu/screenState'
import { shipsOn } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { type ArenaPilots, createArenaPilots } from './arenaPilots'
import { type FleetProgress, type Progress, together } from './fleet'
import { getMenuHeroForPopulation } from './menuHeroes'
import {
  burstFuelOf,
  crewsIn,
  crewsOf,
  nextCrews,
  type PopulationId,
  populationOf,
} from './populations'
import { resetPopulations } from './savedPopulations'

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
    if (!isStartScreen(screen().sub)) return crewsIn(state)
    const world = worldOfGame(game)
    if (game === 'campaign') return crewsOf(game, world)
    const { opponents, ships } = settings()
    const others = game === 'arena' ? opponents : shipsOn(worldOf(world), ships)
    return nextCrews(game, world, others)
  }
  return () => together(fleetProgress(), crews())
}

const [resetting, setResetting] = createSignal(false)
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
  const { screen, paused, worldOfGame } = useGameScreen()
  const { settings } = useSettings()
  let pilots: ArenaPilots | undefined

  /** The game that has pilots. A player who is alone in the arena has none. */
  const game = createMemo(() => {
    const now = resetting() ? null : gameWithPilots(screen())
    return now === 'arena' && settings().opponents === 0 ? null : now
  })
  /** Only start live training workers when flying the evolving populations (not Heroes). */
  const workerGame = createMemo(() =>
    settings().pilots === 'heroes' ? null : game()
  )
  createEffect(workerGame, (now) => {
    if (now === null) return undefined
    const own = createArenaPilots(setFleetProgress)
    pilots = own
    return () => {
      ended = own.end()
      pilots = undefined
      setFleetProgress({})
    }
  })
  /** The player can fly to another world, and the workers go along. */
  const crews = createMemo(() => {
    const now = workerGame()
    return now === null ? [] : crewsOf(now, worldOfGame(now))
  })
  createEffect(crews, (all) => pilots?.enter(all))

  let evolutionNow = true
  const evolutionOn = createMemo(() => settings().evolution)
  createEffect(evolutionOn, (on) => {
    evolutionNow = on
  })

  let isAliveNow = false
  const isAlive = createMemo(() => screen().phase !== 'title' && !paused())
  createEffect(isAlive, (isIt) => {
    isAliveNow = isIt
    if (!isIt) return undefined
    return () => {
      isAliveNow = false
      if (evolutionNow) pilots?.rest()
    }
  })
  onTick(() => {
    if (isAliveNow && evolutionNow) pilots?.look(engine.state)
  })

  // Pre-baked CPPN heroes fly on the title screen, and in live games when Pilots is set to Heroes.
  let useHeroesNow = false
  const useHeroes = createMemo(() => {
    if (resetting()) return false
    const now = game()
    if (settings().pilots === 'heroes') return now !== null
    return screen().phase === 'title' && now === null
  })
  createEffect(useHeroes, (heroes) => {
    useHeroesNow = heroes
    return () => {
      useHeroesNow = false
    }
  })

  return (playerId) => {
    const player = engine.state.players.get(playerId)
    if (player === undefined) return undefined
    const id = populationOf(player)
    player.burstFuel = id ? burstFuelOf(id) : 'both'
    if (useHeroesNow) return id && getMenuHeroForPopulation(id)
    if (pilots !== undefined) return pilots.pick(player)
    return undefined
  }
}

/**
 * The pilots of Home and of all worlds start from nothing, and so does the league. The old ones are put aside. If the player is in a
 * game, it goes on with new pilots.
 */
export async function resetPilots(): Promise<void> {
  setResetting(true)
  flush()
  await ended
  await resetPopulations()
  clearLeague()
  setResetting(false)
}
