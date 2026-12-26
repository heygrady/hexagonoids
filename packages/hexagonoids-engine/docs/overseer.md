# The overseer's world

Many pilots live all over the globe, and one overseer flies through. It has no end: nobody runs out of lives, and no
score ends anything. `startOverseer(state, playerId, pilots, rng, rocks)` starts it, in place of `startArena`.
Everything else goes through `step()`, as in any game.

## The rules

1. **Nobody sees the overseer, and nothing hits that ship.** The overseer is the player who is not an opponent.
   `canBeHit(state, ship)` says no for that ship, and both kinds of pilot look only at what can be hit. So neither the
   rule-based pilot nor a network gets a number that depends on where the overseer is. The overseer's own shots hit
   rocks and ships like any other.
2. **The pilots are opponents,** as in [the arena](arena.md): endless lives, the same ship and gun, and they can shoot
   each other and crash into each other. After a crash a pilot is back in `ARENA_RETURN_PERIOD`. At the start they
   come in one after another, the last after `ARENA_ENTRY_PERIOD`.
3. **There is no person to stay near.** The arena's rules about that do not hold here:

   | In the arena                                          | Here                                                                       |
   | ----------------------------------------------------- | -------------------------------------------------------------------------- |
   | an opponent comes in near a person, and flies there   | a pilot comes in anywhere, where there is room, and flies in any direction |
   | it waits while no person has a ship                   | it never waits                                                             |
   | it comes in again when it has wandered off            | it stays where it flies                                                    |
   | its gun only works near a person                      | every gun works everywhere                                                 |
   | rocks come in waves around a person                   | the globe holds the same amount of rock, see below                         |

4. **A place with room** (`findRoom`) is the best of 12 random ones: off the overseer's screen, for a ship also 8°
   away from every rock, and then as far from the other ships as can be.

## The rocks

A globe has no edges, so nothing has to come back from anywhere. Rocks drift all over it, and the engine keeps the
amount:

- **`globeRocks` is that amount,** counted in large rocks. Two medium ones count as a large one, and four small ones
  too. When a large rock's worth is gone, a new one comes in, off screen and away from the ships. So the world is
  never dry, and it can never fill up.
- **A new world starts as it will be after an hour:** all over the globe, with as much rock of each size.
- **Small pieces are a third of the rock at most** (`GLOBE_SMALL_SHARE`). If there are more, the oldest ones off
  screen are gone. Learned pilots seldom hit small pieces. Without this rule three quarters of all rocks were small
  after a few minutes, and only a few large ones were left on the whole globe.

A place that somebody has cleared stays quiet until others drift in. That makes it busy in places and calm in others.

Here is what an overseer meets, who cruises at a third of the top speed and never shoots, in three worlds of an hour
for each line. Learned pilots fly the ships (60 generations). "On screen" is within 16° of the ship, and a calm moment
is three seconds or more with at most one rock there:

| World with 20 ships  | Rocks on screen | At most one | Eight or more | Calm moments a minute | Between them, median and longest tenth |
| -------------------- | --------------- | ----------- | ------------- | --------------------- | -------------------------------------- |
| 20 large rocks (Low) | 0.9             | 77%         | 0%            | 3.6                   | 3 s, 10 s                              |
| 32 (Medium)          | 1.5             | 59%         | 0.1%          | 4.1                   | 5 s, 17 s                              |
| 48 (High)            | 2.1             | 39%         | 0.4%          | 3.0                   | 10 s, 34 s                             |
| Play, to compare     | 1.4             | 59%         | 0%            | 4.3                   | 4 s, 17 s                              |

With 10 or 30 ships it is the same, give or take a tenth of a rock. The mix of sizes after ten minutes is still there
after an hour. Pilots have as many rocks around them as the overseer, or a little fewer.

## Copies

`copyGame(state)` gives a copy of a game as it is now, and `startFromCopy(state, copy)` goes on from there, as often
as one likes. A copy is plain data, so it can go to a worker and back. It takes 0.02 ms.

A copy holds no random numbers. Two games from the same copy are the same to the last bit when they get the same
generator and the same keys. New things in such a game get new ids, also in a worker that has made none before.

## What it costs

A step with 30 networks and 110 rocks takes 0.05 ms of processor time in Node, half of it for the networks, and 0.5 ms
at worst. With 30 rule-based pilots it takes 0.16 ms, and 1 ms at worst. `tick.mjs` and `world.mjs` in [the
project](../../../.devnotes/projects/04-living-world/) measure all of this.
