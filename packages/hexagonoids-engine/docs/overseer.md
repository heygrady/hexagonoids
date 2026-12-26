# The overseer's world

The world of [the arena](arena.md), with an overseer in place of the person. Many pilots live there, and the overseer flies
through. It has no end: nobody runs out of lives. `startOverseer(state, playerId, pilots, rng, rocks)` starts it, in place of `startArena`.
Everything else goes through `step()`, as in any game.

## The rules

1. **Nobody sees the overseer, and nothing hits that ship.** The overseer is the player who is not an opponent.
   `canBeHit(state, ship)` says no for that ship, and both kinds of pilot look only at what can be hit. So neither the
   rule-based pilot nor a network gets a number that depends on where the overseer is. The overseer's own shots hit
   rocks and ships like any other.
2. **The pilots are opponents,** as in [the arena](arena.md): they always come back, with the same ship and gun, and they can shoot
   each other and crash into each other. After a crash a pilot is back in `ARENA_RETURN_PERIOD`. At the start they
   come in one after another, the last after `ARENA_ENTRY_PERIOD`.
3. **A new ship comes in anywhere on the globe, also in view.** There is no person whom it should meet, or whom it
   could harm. It keeps its distance from the other ships, and not from the overseer. So wherever one looks, and from
   however far away, one sees as large a share of the ships as of the globe. Ships live for seconds, so a
   place where none may come in would stay empty.

`setOpponents(state, pilots)` changes how many there are while the world goes on, and `state.globeRocks` how much rock
there is. New ships and rocks come in, the last pilots leave, and rocks that are too many are not replaced.

Everything else is as in the arena: nothing that lives is ever moved, and [the
rocks](rocks.md#the-rocks-of-the-globe) are the same.

## Copies

`copyGame(state)` gives a copy of a game as it is now, and `startFromCopy(state, copy)` goes on from there, as often
as one likes. A copy is plain data, so it can go to a worker and back. It takes 0.02 ms.

A copy holds no random numbers. Two games from the same copy are the same to the last bit when they get the same
generator and the same keys. New things in such a game get new ids, also in a worker that has made none before.

## What it costs

A step with 30 networks and 110 rocks takes 0.04 ms of processor time in Node, a third of it for the networks, and 0.3 ms
at worst. With 60 networks and 270 rocks it takes 0.1 ms, and 0.33 ms at worst. With 30 rule-based pilots it takes 0.07 ms, and
0.5 ms at worst. `tick.mjs` and `world.mjs` in [the
project](../../../.devnotes/projects/04-living-world/) measure all of this.
