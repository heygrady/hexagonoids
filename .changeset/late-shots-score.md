---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-app': patch
---

A shot scores even if the ship that fired it crashed before it hit. Once the game is over, the score is final.

A bullet has the `playerId` of the player who fired it, in place of `ownerId`, the ship. In training, `landShots()` lets the shots that are still in the air land after the last crash, and they count.
