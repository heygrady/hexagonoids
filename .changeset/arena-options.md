---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-engine': minor
---

The other ships in the arena learn when they die. While a ship is away, its population evolves for as many generations as fit into
those four seconds, and the newest pilot comes back in it. While everybody flies, or in a pause, nobody learns, and the
computer has its rest. Each ship keeps its goal for the whole game.

The arena has more choices: 1 to 10 opponents, and "Rocks" from Low to Max.

For code that uses the engine: `createOpponentPilots` gives `createPilot` the id of the player.
