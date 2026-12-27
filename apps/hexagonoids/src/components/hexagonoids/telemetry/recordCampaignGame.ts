import type { Round, WorldId } from '@heygrady/hexagonoids-engine'
import { campaignGameDone } from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import { type Campaign, roundsWon, ROUNDS_TO_WIN } from '../campaign/campaign'
import { pointsOfRound } from '../campaign/roundPoints'

/** Records a game of a campaign when its last round is over. `campaign` is as it was before that. */
export function recordCampaignGame(
  world: WorldId,
  { won, lost }: Campaign,
  rounds: readonly Round[],
  { rocks, opponents }: { rocks: number; opponents: number }
): void {
  if (!import.meta.env.TELEMETRY) return
  record(campaignGameDone, {
    world,
    place: won.length + 1,
    tries: lost + 1,
    won: roundsWon(rounds) >= ROUNDS_TO_WIN,
    rocks,
    opponents,
    rounds: rounds.map((round) => {
      const { mine, theirs, best } = pointsOfRound(round)
      return { mine, best, together: theirs }
    }),
  })
}
