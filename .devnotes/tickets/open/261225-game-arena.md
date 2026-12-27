---
title: Arena mode, a game against other ships
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

A new game in the main menu: Arena. Other ships fly around in the player's world, 1 to 10 of them, 8 to start
with. [Pilots that learn](261225-agents-learning-pilots.md) fly them.

What it does, and the numbers that tune it, are in
[the engine's docs](../../../packages/hexagonoids-engine/docs/arena.md). How the app shows it is in
[how the game is put together](../../../apps/hexagonoids/docs/structure.md#arena).

Choices made here, for the owner to confirm by playing:

- Ships can shoot each other and crash into each other. All have the same number of ships. Opponents always come
  back, but after the last one they start again at 0 points. A new round changes neither their points nor their lost ships.
- A kill is worth 1000 points.
- After a game of three rounds its result has a row to play again, so that takes one key
  ([261226-game-arena-options](261226-game-arena-options.md)).
- High scores shows two tables next to each other, one for games alone and one for games with opponents.
- Opponents fly seven kinds of ship, which the owner picked from several rounds of designs: a diamond, a fork, a
  wing, a glider, a swallow, a ray and a manta. Dropped: the saucer of 1979, a kite with a line across it, whose
  back looked like a flame, and a triangle, which was too much like the player's ship. The lights colour all ships
  like rocks. The player's is white because it is under the spotlight.
- The goal is opponents that learn while the owner plays. The simple pilots stay until then.

Simulated, with a stand-in for a decent player, 16 games each:

| Opponents                         | 2     | 4     | 10    |
| --------------------------------- | ----- | ----- | ----- |
| First ship in view after          | 4.9 s | 2.6 s | 1.7 s |
| Time with a ship in view          | 42%   | 54%   | 69%   |
| Longest time alone, typical       | 12 s  | 9 s   | 7 s   |
| One life, typical                 | 26 s  | 28 s  | 15 s  |
| A whole game, typical             | 108 s | 129 s | 108 s |
| Kills in a game                   | 8.9   | 8.6   | 6.2   |
| Lives lost to a shot              | 66%   | 50%   | 59%   |

Opponents do not all hunt the player. With four of them, they shoot each other down more often than the player.

## Done when

- [x] The menu, the rules, the pilots, the sounds, the look and the high scores are in, with tests.
- [x] It runs at 60 frames a second with 10 opponents.
- [x] The owner has played it, and likes the ships.
- [ ] The numbers are right: the skill of the opponents, and 1000 points for a kill.

## Log

- 2026-12-25: filed and built. Waiting on the owner to play it.
- 2026-12-25: the owner played it, and wanted ships in the colours of the lights and with a design of their own.
  Found on the way: the first explosion deleted the material that ships and rocks share, also in the normal game.
