import type { Results } from './Match.js'

/**
 * Picks the player to show to people: the one that lost the fewest matches, and among those the one
 * that did best. A player that wins often but loses now and then is not a champion.
 *
 * The matches must be new ones. In the matches that they learned from, all of them look good.
 * @param {Results} results - Every player's result in every match
 * @returns {number} The champion, or -1 without matches
 */
export function pickChampion(results: Results): number {
  const players = results[0]?.length ?? 0
  let champion = -1
  let fewest = Infinity
  let most = -Infinity
  for (let player = 0; player < players; player++) {
    let losses = 0
    let sum = 0
    for (const match of results) {
      const result = match[player] ?? 0
      if (result === 0) losses++
      sum += result
    }
    if (losses < fewest || (losses === fewest && sum > most)) {
      champion = player
      fewest = losses
      most = sum
    }
  }
  return champion
}
