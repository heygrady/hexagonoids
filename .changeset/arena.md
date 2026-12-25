---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-app': minor
---

Add the arena: a game with 2 to 10 other ships, which shoot at you and at each other. Shooting one down is worth
1000 points. The other ships come in seven shapes, another mix in each game. The arena has high scores of its own.

For code that uses the engine: `startArena` starts such a game, and `createOpponentPilots` presses the keys of the
opponents. A `Pilot` is one function that sees the game and gives keys, so a trained agent can take the place of
`createRulePilot`. `restartGame` now removes all players, not only the one it starts.
