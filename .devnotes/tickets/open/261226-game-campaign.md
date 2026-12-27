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
- **It does not get harder from place to place.** The first versions had fewer rocks and pilots at first. That made the start dull, and the worlds are
  what makes each game different. So every world has all of its pilots, and the player chooses the rocks. High is what it starts with.
- **After a round the board has the player next to the world,** one line for each round so far. Whoever has more stands out. No words explain it.
- **A finished game counts at once,** also if the player leaves before the flight to the next world.

## What was measured

What the pilots of a world make in a round counts, also of those that lose their fourth ship and start again. So they make as many points a
second as they are many, 33 to 43 each, and three to eight times as many as were on the board at the end of a round.

**A person is about four times as fast as the rule-based pilot.** In 24 recorded rounds on Home with High rocks and 8 opponents a person made 255
points a second (131 to 364), and the rule-based pilot makes 52 there. The pilots in the recordings made 24 each. So the person would have won 16
of the 24 rounds against all of them, and the rule-based pilot wins next to none. That is why it cannot say how hard a world is for a person.

### Each world at High

Rocks and ships in the picture are at the normal distance, with the rule-based pilot in the player's seat. On Home at High a person had 6.1 rocks in
the picture (the middle one of 58 recordings), and this simulation says 6.2. The last column compares the person's points a second on Home with those
of the pilots here, as good as they were in the recordings. Nobody knows yet how fast people are on the other worlds.

| World  | Pilots | Rocks in the picture | None at all | A ship lives | Three or more ships in the picture | Rounds won by a person |
| ------ | ------ | -------------------- | ----------- | ------------ | ---------------------------------- | ---------------------- |
| Home   | 8      | 6.2                  | 0%          | 19 s         | 1.7%                               | 82%                    |
| Ultima | 8      | 6.7                  | 0%          | 15 s         | 6.1%                               | 42%                    |
| Pale   | 8      | 7.4                  | 0%          | 17 s         | 6.2%                               | 62%                    |
| Brim   | 8      | 7.7                  | 0%          | 15 s         | 5.9%                               | 52%                    |
| Cinder | 9      | 8.6                  | 0%          | 17 s         | 5.1%                               | 46%                    |
| Amber  | 9      | 8.7                  | 0%          | 15 s         | 6.0%                               | 43%                    |
| Rust   | 9      | 9.6                  | 0%          | 20 s         | 7.7%                               | 55%                    |
| Haze   | 10     | 5.9                  | 1%          | 18 s         | 3.3%                               | 33%                    |
| Deep   | 10     | 5.0                  | 1%          | 24 s         | 2.3%                               | 47%                    |
| Halo   | 10     | 4.8                  | 2%          | 21 s         | 2.4%                               | 50%                    |
| Magnus | 10     | 4.7                  | 1%          | 15 s         | 2.5%                               | 38%                    |

- **No world is empty at High,** so all have the same rock for their ground. With Medium and 3 pilots, Pale had 2.7 rocks in the picture.
- **One pilot more or less changes a lot:** Haze is at 67% with 9 of them, Rust at 80% with 8.
- **Pilots that have learned much longer are harder.** Against networks of 310 generations from a training of its own, a person would win only 3 to 17%.
- **Max does not make it harder to win a round,** by the same estimate: 44 to 75%. There are nearly twice as many rocks, and a ship lives for 13 to 17
  seconds. But the pilots crash more often as well.

## Done when

- [x] All ten worlds can be played, one after the other, and the campaign goes on another day.
- [x] The flight from one world to the next.
- [x] The telemetry has each game: the world, the tries, and the points of the player, of the best pilot and of all of them.
- [x] An end with all worlds and their points, and a list of high scores.
- [ ] The number of pilots on each world is right for people, by their recorded games.
- [ ] The owner has played it.

## Log

- 2026-12-26: the first version.
- 2026-12-26: opponents keep their points from round to round now, so a world has a count of its own for each round.
- 2026-12-26: the end with all worlds and the list of high scores, and the second table.
- 2026-12-26: the table by place is in use.
- 2026-12-26: the ramp is gone. All worlds are full from the start, and the player chooses the rocks.
- 2026-12-26: a world that is won opens in the arena ([261226-game-arena-worlds](261226-game-arena-worlds.md)).
