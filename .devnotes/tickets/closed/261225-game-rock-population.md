---
title: Keep the world around a ship full of rocks
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

The owner says that the game does not feel populated with rocks, and that a rock that drifts away does not
come back for quite a while. The old rules copied the arcade game, where the screen wraps. On a globe a rock
that leaves the screen is gone.

Measured with a simple pilot, one ship, in the third to fifth minute of a game:

| Measure                                    | Old rules | New rules | 1979 rules |
| ------------------------------------------ | --------- | --------- | ---------- |
| Rocks on screen                            | 2.8       | 5.0       | 11.2       |
| Rocks in the world                         | 37        | 10        | 11         |
| Time with an empty screen                  | 13%       | 4%        | 3%         |
| Time until a rock that left is back (half) | 40 s      | 4 s       | 0 s        |

Under the old rules this did not change as the game went on. Now it climbs from wave to wave.

The rules and their five numbers are in
[how rocks fill the world](../../../packages/hexagonoids-engine/docs/rocks.md). They hold for several ships in
one world as well, for the arena mode that the owner wants.

## Done when

- [x] The engine has the new rules, with tests, and training uses the same ones.
- [x] The scenario bank is built again under the new rules.
- [x] The owner has played it, and the five numbers are right.
- [x] It is in the complete game.

## Log

- 2026-12-25: filed and built, on a branch of its own. Waiting on the owner to play it.
- 2026-12-25: the bank comes from the same agents as before, which learned under the old rules. The one
  after the next training replaces it ([261225-agents-retrain](../open/261225-agents-retrain.md)).
- 2026-12-25: the owner played it to 19,000 points, finds it far more fun, and wants it in as it is. Closed.
