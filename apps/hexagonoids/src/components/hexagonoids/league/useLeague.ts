import { EARTH } from '@heygrady/hexagonoids-engine'
import { turnDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import { useEngine, useEngineEvent } from '../engine/EngineProvider'
import { useSettings } from '../menu/SettingsProvider'
import { type ColonyId, isColony } from '../worlds/colonies'
import { addPoints, loseShip } from './league'

/**
 * Counts what the envoys do in the arena on Earth. Only the populations that go on from visit to visit count. Between two rounds
 * nobody gets points, so a ship that is lost then is no loss either.
 */
export function useLeague(): void {
  const { state } = useEngine()
  const { settings } = useSettings()

  const envoyOf = (playerId: string): ColonyId | undefined => {
    if (state.world.id !== EARTH.id || state.endedAt !== null) return undefined
    if (settings().population !== 'current') return undefined
    const { from } = state.players.get(playerId) ?? {}
    return isColony(from) ? from : undefined
  }

  useEngineEvent('onScoreChanged', (playerId, _score, points) => {
    const world = envoyOf(playerId)
    if (world !== undefined && points > 0) addPoints(world, points)
  })
  useEngineEvent('onPlayerDied', (playerId) => {
    const from = envoyOf(playerId)
    if (from === undefined) return
    const points = loseShip(from)
    if (import.meta.env.TELEMETRY && points !== undefined) {
      record(turnDone, { from, points })
    }
  })
}
