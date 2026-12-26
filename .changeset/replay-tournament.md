---
'@heygrady/tournament-strategy': minor
---

`ReplayTournament` takes the place of `GlickoStrategy` and `SwissTournamentStrategy`, which are gone with all their options. Everybody plays the same matches, a match is worth the same however many win it, and the matches that the best players lost come back. It needs only a function that plays a match from a seed, for one player or many. `pickChampion` picks the player that lost the fewest matches.
