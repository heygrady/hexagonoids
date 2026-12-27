---
'@heygrady/hexagonoids-environment': minor
---

Pilots learn in the same world that they meet in the arena. With `others`, `simulateGame` starts the arena on the whole globe.

`simulateGame` has two new settings. `startSpeed` gives each new ship of the agent a push in a random direction, up to that share
of the top speed, so that it has to fly from the first second. `isOver` ends a flight early. Training uses half of the top speed.
