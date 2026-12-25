---
'@heygrady/hexagonoids-engine': minor
---

The ship turns the same at every frame rate. A short press turned it less at 30 steps a second, and more at 144, than at 60, the rate that the game was tuned at. Agents train at 30 steps a second, so they now fly a ship that turns as the player's does.
