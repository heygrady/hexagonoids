---
"@heygrady/tournament-strategy": minor
---

Upgrade `ReplayTournament` and add Bradley-Terry / Elo player ranking:

- Select Hall of Fame champions using `pickChampion(results, credit)` (all-rounder with fewest losses, then highest raw score, breaking ties by shared credit) while keeping `shareCredit` for population fitness so specialists still thrive.
- Replace random Hall of Fame eviction with MaxSolve-style coverage utility eviction, keeping unique hard opponents over easy or redundant ones, with backwards-compatible `save`/`restore`.
- Add `maxChampions` and `replayShare` options to `ReplayTournamentOptions`.
- Export `rankPlayers(results, options?)` for cross-generation and cross-population Bradley-Terry / Elo ratings (anchored at mean 1500) supporting both shared-match `Results` and pairwise win matrices.
