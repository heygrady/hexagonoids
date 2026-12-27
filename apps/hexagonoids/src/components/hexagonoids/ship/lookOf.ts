import { isOpponent, type PlayerState } from '@heygrady/hexagonoids-engine'

import { COLONIES, isColony } from '../worlds/colonies'
import { OPPONENT_LOOKS, type ShipLook } from './shipShapes'

/**
 * What a player's ship looks like. Each world has its own ship.
 *
 * Opponents who are from Earth fly all kinds, and keep theirs for the whole game. The moment at which the game started decides
 * who flies what, so each game has another mix.
 */
export const lookOf = (player: PlayerState | undefined): ShipLook => {
  if (player === undefined || !isOpponent(player)) return 'player'
  if (isColony(player.from)) return COLONIES[player.from].look
  const number = Number(player.id.split('-').at(-1))
  const turn = Math.floor(player.startedAt ?? 0) + number
  return OPPONENT_LOOKS[turn % OPPONENT_LOOKS.length] ?? 'diamond'
}
