import type { Round, World } from '@heygrady/hexagonoids-engine'
import { campaignGameDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import {
  type Campaign,
  pilotsOn,
  roundsWon,
  ROUNDS_TO_WIN,
} from '../campaign/campaign'
import { pointsOfRound } from '../campaign/roundPoints'
import type { RockLevel } from '../menu/settings'

/** Records a game of a campaign when its last round is over. `campaign` is as it was before that. */
export function recordCampaignGame(
  world: World,
  { won, lost }: Campaign,
  rounds: readonly Round[],
  rocks: RockLevel
): void {
  if (!import.meta.env.TELEMETRY) return
  record(campaignGameDone, {
    world: world.id,
    place: won.length + 1,
    tries: lost + 1,
    won: roundsWon(rounds) >= ROUNDS_TO_WIN,
    rocks,
    opponents: pilotsOn(world),
    rounds: rounds.map((round) => {
      const { mine, theirs, best } = pointsOfRound(round)
      return { mine, best, together: theirs }
    }),
  })
}
