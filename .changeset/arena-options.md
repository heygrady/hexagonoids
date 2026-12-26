---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-engine': minor
---

The other ships in the arena learn when they die. While a ship is away, its population evolves for as many generations as fit into
those four seconds, and the newest pilot comes back in it. While everybody flies, or in a pause, nobody learns, and the
computer has its rest. Each ship keeps its goal for the whole game.

The arena has more choices: 1 to 10 opponents, "Rocks" from Low to High, and who flies. "Current" goes on with your population.
"Fresh" starts a new one for each game, and leaves yours alone. "Heroes" are the best pilots of your population so far. They
have flown many games that they had not seen before, so none of them is there by luck.

For code that uses the engine: `createOpponentPilots` gives `createPilot` the id of the player.
