---
title: Each world has pilots of its own
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

The third step to [a solar system](../../projects/05-solar-system/README.md). Ten worlds each have a population that learns there and sends
its best to the arena on Home. [How it works](../../../apps/hexagonoids/docs/structure.md#pilots-that-learn), and
[what was measured](../../projects/05-solar-system/README.md#what-the-populations-showed).

## Decisions

- **The three old populations stay.** They are where the worlds come from, and nothing deletes them. A reset puts them aside with all others. A copy flies well on every world at
  once, so nobody starts at nothing.
- **An envoy learns at home,** by the rules of its own world, each time that it loses a ship in the arena.
- **Four ships, and then the points start again.** The league keeps the last 20 turns of each world and goes by the middle one.
- **With fewer than ten opponents, the worlds take turns.** Those that waited longest go first.
- **On its own world a population flies with eight different networks,** or all ships would do the same.
- **The name of a world is on the board only while it is open.** During the game a line is a ship and its points, as before.
- **Only what is on the screen runs.** A population is loaded when it learns for the first time.

## Done when

- [x] Ten populations, saved, with a goal and a ship each.
- [x] The arena on Home has envoys, and every other world has its own pilots.
- [x] The league counts turns, and the telemetry has them too.
- [x] The populations from before are the same to the last byte after a game.
- [ ] Ships for all ten. There are seven, so three are used twice.
- [ ] The owner has played it.

## Log

- 2026-12-26: built.
- 2026-12-26: the envoys fly in the arena on every world now ([261226-game-arena-worlds](261226-game-arena-worlds.md)).
