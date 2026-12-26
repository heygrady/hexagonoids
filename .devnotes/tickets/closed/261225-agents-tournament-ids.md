---
title: Two faults with player ids in tournaments
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

**1. Ids can clash with more than 64 species.** In a tournament, each player's id is made from two numbers: its species and its place in the species.
`packages/tournament-strategy/src/entities/toId.ts` packs both into one number, and says it has room for
67 million of each. It does not. The operators it uses keep only 32 bits, so only the last 6 bits of the
species survive.

Species 0 and species 64 therefore get the same ids: `toId([0, 0])` and `toId([64, 0])` are both 0. Two
players with one id share a rating and a list of opponents. Only tic-tac-toe uses tournaments, and it
takes a species number of 64 or more to see this, so it is rare.

**2. Players are grouped by the wrong score.** After a round, `groupByScoreBrackets` in
`SwissTournamentStrategy.ts` puts players with the same score together. The scores are kept by player id,
but it looks them up by the player's place in its species. So players of every species after the first get
the score of somebody else, or 0. Tic-tac-toe is not affected: it uses `GlickoStrategy`, which pairs
players by their rating in `glicko/createMatches.ts`.

## Done when

- [ ] Different players always get different ids, for the whole range that the function accepts.
- [ ] A test covers species that are 64 apart.
- [ ] A test with two species shows that players meet others with the same score.

## Log

- 2026-12-25: filed. Checked by running the function.
- 2026-12-25: this goes away with the new tournament
  ([261225-agents-ttt-tournament](261225-agents-ttt-tournament.md)), if that one does not pack ids.
- 2026-12-25: added the second fault, found by reading the code during the move to the neat-js release.
- 2026-12-25: cancelled. Both strategies are gone, and `ReplayTournament` makes no ids.
