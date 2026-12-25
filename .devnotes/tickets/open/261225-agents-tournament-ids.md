---
title: Tournament ids can clash with more than 64 species
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

In a tournament, each player's id is made from two numbers: its species and its place in the species.
`packages/tournament-strategy/src/entities/toId.ts` packs both into one number, and says it has room for
67 million of each. It does not. The operators it uses keep only 32 bits, so only the last 6 bits of the
species survive.

Species 0 and species 64 therefore get the same ids: `toId([0, 0])` and `toId([64, 0])` are both 0. Two
players with one id share a rating and a list of opponents. Only tic-tac-toe uses tournaments, and it
takes a species number of 64 or more to see this, so it is rare.

## Done when

- [ ] Different players always get different ids, for the whole range that the function accepts.
- [ ] A test covers species that are 64 apart.

## Log

- 2026-12-25: filed. Checked by running the function.
- 2026-12-25: this goes away with the new tournament
  ([261225-agents-ttt-tournament](261225-agents-ttt-tournament.md)), if that one does not pack ids.
