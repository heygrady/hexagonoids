---
"@heygrady/hexagonoids-demo": minor
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-engine": minor
"@heygrady/hexagonoids-app": minor
---

Agents learn to play. They now see 30 numbers that carry the judgements of a pilot: how close rocks and ships are in each direction, how soon something hits the ship, and where to aim. In the same training time they make more than twice the points per ship, and for the first time they get out of the way.

They are trained for one of three goals: `hunter`, `miner` or `generalist` (`demo train --goal`, `createTraining({ goal })`). A flight is scored in points until its first crash, on average over 8 flights. Hits count in full only when the ship is in motion, three in ten shots hit and the flight lasts, so that no agent learns to be a gun that turns on the spot.

`createNetworkPilot` flies a ship of the arena with a network, and `createHeroPilot` takes the newest network with each new ship. All agents have hands about as slow as a person's: ten decisions a second, 100 to 165 ms late, at most one shot in 0.6 seconds, and an aim at ships that is up to 80 degrees off.

`simulateGame` gives `GameMetrics`. `spareShips: 0` ends a game at the first crash, and `others` plays it in the arena. `demo exam --others 4` does the same, and also reports ships shot down and time in motion. The old score, its scenarios and curriculum are gone, and with them the profiles, the lab, `demo baseline`, `demo scenarios`, `demo lab` and most options of `demo train`. `encodeGameState` takes the spatial queries as its third argument. The engine exports `canBeHit`.
