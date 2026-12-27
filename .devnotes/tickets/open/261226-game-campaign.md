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
- **It counts what they made in this round.** The pilots keep the points on their lines from round to round, until their fourth lost ship. If those
  counted, a world would begin the second round ahead, and lose points in the middle of one.
- **It gets harder by the place in the order, and not by the world.** One table has the rocks, from Medium to Max, and the pilots.
- **After a round the board has the player next to the world,** one line for each round so far. Whoever has more stands out. No words explain it.
- **A finished game counts at once,** also if the player leaves before the flight to the next world.

## What was measured

What the pilots of a world make in a round counts, also of those that lose their fourth ship and start again. So they make as many points a
second as they are many, 33 to 43 each, and three to eight times as many as were on the board at the end of a round.

**A person is about four times as fast as the rule-based pilot.** In 24 recorded rounds on Home with High rocks and 8 opponents a person made 255
points a second (131 to 364), and the rule-based pilot makes 52 there. The pilots in the recordings made 24 each. So the person would have won 16
of the 24 rounds against all of them, and the rule-based pilot wins next to none. That is why it cannot say how hard a world is for a person.

The last two columns compare the person's points a second with those of the pilots in 24 rounds on each world. It is only an estimate, because the
person was on Home with 80 rocks, and nobody knows yet how fast people are elsewhere.

| Place | World  | Rocks | Pilots | Won by the rule-based pilot | By a person, networks of 310 generations | By a person, pilots as good as in the recordings |
| ----- | ------ | ----- | ------ | --------------------------- | ---------------------------------------- | ------------------------------------------------ |
| 1     | Pale   | 32    | 3      | 17%                         | 99%                                      | 100%                                             |
| 2     | Rust   | 38    | 5      | 0%                          | 89%                                      | 98%                                              |
| 3     | Haze   | 46    | 8      | 0%                          | 25%                                      | 74%                                              |
| 4     | Cinder | 54    | 6      | 0%                          | 60%                                      | 91%                                              |
| 5     | Brim   | 64    | 5      | 4%                          | 86%                                      | 98%                                              |
| 6     | Magnus | 74    | 10     | 0%                          | 16%                                      | 52%                                              |
| 7     | Amber  | 86    | 8      | 0%                          | 26%                                      | 77%                                              |
| 8     | Halo   | 98    | 10     | 0%                          | 14%                                      | 53%                                              |
| 9     | Deep   | 112   | 10     | 0%                          | 7%                                       | 47%                                              |
| 10    | Ultima | 128   | 7      | 0%                          | 18%                                      | 67%                                              |

The number of pilots decides it, and the rocks hardly do. Of 36 rounds on each world the rule-based pilot wins 44 to 97% against one or two pilots,
8 to 50% against three, 0 to 14% against four, and 0 to 3% against five. Large worlds have more pilots, so Haze is harder than its place says.

## Done when

- [x] All ten worlds can be played, one after the other, and the campaign goes on another day.
- [x] The flight from one world to the next.
- [x] The telemetry has each game: the world, the tries, and the points of the player, of the best pilot and of all of them.
- [ ] An end with all worlds and their points, and a list of high scores.
- [ ] The table is right for people, by their recorded games.
- [ ] The owner has played it.

## Log

- 2026-12-26: the first version.
- 2026-12-26: opponents keep their points from round to round now, so a world has a count of its own for each round.
