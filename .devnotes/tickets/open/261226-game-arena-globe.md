---
title: The whole globe is the arena
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

Ships that flew away seemed to come back at once, because the arena moved everything that got too far from the person. In
Play that is right for rocks. In the arena the opponents should be permanent, and the whole world alive, above all when one looks at
the whole globe with the V key.

## Done when

- [x] Nothing that lives is ever moved in the arena, neither ships nor rocks.
- [x] A new ship comes in at rest, off screen, with room around it.
- [x] The rocks feel like Play, for a person who hunts, who stays in one place and who flies fast.
- [x] One meets somebody a quarter to a third of the time, without tricks.
- [x] Training flies in the same world, and is still fast.
- [x] Play is the same to the last bit.
- [ ] The owner has played it.

## Choices

- **New ships come in at most 60° from the person.** How often a ship is on the screen, for a person who only flies about and for
  one who hunts, with learned pilots, in three games of 20 minutes:

  | Opponents | Anywhere | Within 60° | Within 40° |
  | --------- | -------- | ---------- | ---------- |
  | 4         | 7%, 27%  | 15%, 26%   | 14%, 30%   |
  | 6         | 14%, 28% | 20%, 33%   | 23%, 38%   |
  | 10        | 18%, 32% | 28%, 37%   | 33%, 45%   |

  40° is close to the corners of the screen, which are 29° away. Then ships would seem to come out of nowhere again.
- **8 opponents to start with:** 24% for the first person and 37% for the second, in games of an hour. The old arena had somebody
  there 62% of the time with 3 or 4, because it kept them near.
- **The same rocks as in the overseer's world:** 20, 32, 80 and 128 for Low, Medium, High and Max. The numbers for each kind of person are in [the
  engine's docs](../../../packages/hexagonoids-engine/docs/rocks.md#the-rocks-of-the-globe).
- **Rule-based pilots leave out rocks that are more than 64° away.** With 75 rocks on the globe, they made training three times
  slower. No such rock can come near in the time that they think ahead. In Play they do the same as before.

## For the training

One flight of a learned network, as the third of its goals has it. "Near" is another ship within 14°:

| World               | Time for a flight | Another ship is near | Ships hit a minute |
| ------------------- | ----------------- | -------------------- | ------------------ |
| Before, with 2      | 3.8 ms            | 27%                  | 2.2                |
| The globe, with 2   | 5.0 ms            | 15%                  | 1.2                |
| The globe, with 10  | 13.1 ms           | 20%                  | 2.1                |

So a hunter has less to hunt with only 2 others. More of them cost time.

## Log

- 2026-12-26: filed and built. The numbers come from `world.mjs` in
  [the project](../../projects/04-living-world/README.md).
- 2026-12-26: added Max with 128 large rocks, because High was still easy for a good player.
