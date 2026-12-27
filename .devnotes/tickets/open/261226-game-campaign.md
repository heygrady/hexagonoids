---
title: From world to world, against the pilots of each
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

The last step to [a solar system](../../projects/05-solar-system/README.md): a game that goes through all ten worlds.
[How it works](../../../apps/hexagonoids/docs/structure.md#campaign).

## Decisions

- **The weakest world comes first.** The order is that of the league in the arena, and it stands still during a campaign. A world without 20
  turns there keeps its place, and one that is only a little better does not pass the next.
- **Three rounds on each world, and two of them open the next.** Who loses plays there again at once. No screen asks for anything.
- **A round is won with more points than all pilots of the world together.** In the arena one has to be better than the best pilot. A person makes
  several times more points than that one, so on no world would it be a contest.
- **It gets harder by the place in the order, and not by the world.** One table has the rocks, from Medium to Max, and the pilots.
- **After a round the board has the player next to the world,** one line for each round so far. Whoever has more stands out. No words explain it.
- **A finished game counts at once,** also if the player leaves before the flight to the next world.

## What was measured

A rule-based pilot in the player's seat, 24 rounds on each world, against networks of about 310 generations.

| Place | World  | Rocks | Pilots | Seconds a round | Own points | All pilots | Rounds won against the best | against all |
| ----- | ------ | ----- | ------ | --------------- | ---------- | ---------- | --------------------------- | ----------- |
| 1     | Pale   | 32    | 3      | 89              | 5,350      | 3,350      | 75%                         | 71%         |
| 2     | Rust   | 38    | 5      | 81              | 4,950      | 7,400      | 71%                         | 42%         |
| 3     | Haze   | 46    | 8      | 92              | 3,600      | 9,150      | 50%                         | 25%         |
| 4     | Cinder | 54    | 6      | 78              | 4,900      | 8,000      | 71%                         | 21%         |
| 5     | Brim   | 64    | 5      | 87              | 5,200      | 5,800      | 79%                         | 63%         |
| 6     | Magnus | 74    | 10     | 77              | 4,000      | 9,100      | 63%                         | 21%         |
| 7     | Amber  | 86    | 8      | 62              | 3,750      | 9,000      | 63%                         | 4%          |
| 8     | Halo   | 98    | 10     | 70              | 3,950      | 9,200      | 75%                         | 13%         |
| 9     | Deep   | 112   | 10     | 52              | 2,600      | 8,800      | 46%                         | 0%          |
| 10    | Ultima | 128   | 7      | 51              | 2,600      | 6,400      | 63%                         | 8%          |

Times and points are the middle one of 24, so small differences between two worlds say little. People play better than this pilot, and the telemetry has
the points of each round for both rules.

## Done when

- [x] All ten worlds can be played, one after the other, and the campaign goes on another day.
- [x] The flight from one world to the next.
- [x] The telemetry has each game: the world, the tries, and the points of the player, of the best pilot and of all of them.
- [ ] An end with all worlds and their points, and a list of high scores.
- [ ] The table is right for people, by their recorded games.
- [ ] The owner has played it.

## Log

- 2026-12-26: the first version.
