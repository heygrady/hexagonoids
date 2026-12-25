import { isOpponent, type PlayerState } from '@heygrady/hexagonoids-engine'

import { OPPONENT_LOOKS, type ShipLook } from './shipShapes'

/**
 * What a player's ship looks like. Opponents keep their ship for the whole game. The moment at which the game
 * started decides who flies what, so each game has another mix.
 */
export const lookOf = (player: PlayerState | undefined): ShipLook => {
  if (player === undefined || !isOpponent(player)) return 'player'
  const number = Number(player.id.split('-').at(-1))
  const turn = Math.floor(player.startedAt ?? 0) + number
  return OPPONENT_LOOKS[turn % OPPONENT_LOOKS.length] ?? 'triangle'
}
