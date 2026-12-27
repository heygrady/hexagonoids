import { isOpponent } from '../player/isOpponent.js'
import type { GameState, ShipState } from '../types.js'

/** The ships of the people in the game: of all players who are not opponents. */
export function findPeople(game: GameState): ShipState[] {
  const ships: ShipState[] = []
  for (const player of game.players.values()) {
    if (isOpponent(player) || player.shipId == null) continue
    const ship = game.ships.get(player.shipId)
    if (ship !== undefined) ships.push(ship)
  }
  return ships
}
