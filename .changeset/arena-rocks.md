---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-app': minor
---

The arena is the whole globe. Before, ships and rocks that flew away came in again near you. Now nothing that lives is ever
moved: a ship that flies out of sight is still out there, and you can go after it. A new ship comes in at rest, out of sight, on
your side of the globe. There are 8 opponents at first, in place of 4, so that you still meet somebody.

The globe always holds the same amount of rock, so the arena is never dry and never a swarm. "Rocks" in the menu sets how much: 20,
32, 80 or 128 large rocks for Low, Medium, High and Max. Medium gives about as many on screen as Play. Max is for players who
find High easy: there is hardly a calm moment. Nothing changes in Play.

For code that uses the engine: the amount is the last argument of `startArena`. `findRoom` gives a place with room for something
new. `ARENA_RANGE` is gone, and rule-based pilots leave out rocks on the other side of the globe, which makes them faster.
