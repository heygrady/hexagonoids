---
title: A mode to watch over a world of pilots
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

A world full of pilots that live, die and evolve, for as long as one likes, and a person who flies through it as the
overseer. The plan is in [a living world](../../projects/04-living-world/README.md#2-overseer-a-mode-of-its-own). How
the world works is in [the engine's docs](../../../packages/hexagonoids-engine/docs/overseer.md).

## Done when

- [x] The engine has the world: nobody sees or hits the overseer, whose shots hit rocks and ships. It runs without a
  page.
- [x] Rocks are on the whole globe: busy in places, calm in others, never a swarm, and the same after an hour.
- [x] Pilots that learned in the arena fly sensibly here, and a step with 30 of them takes well under 2 ms.
- [x] A game can be copied, and started from a copy, also in a worker.
- [x] The main menu has "Overseer", with one short screen: Play, Ships, Rocks and Back.
- [x] The world goes on when one comes back from the menu.
- [x] Pilots learn when they die, with the code of the arena's [learning on
  death](../../projects/04-living-world/README.md#1-the-arena-options-and-learning-on-death).
- [x] The screen shows the generations and the average of the pilots, and no score or lives.
- [ ] The owner has played it.

## Choices

- **Low is 20, Medium is 32 and High is 80** (`rocks` of `startOverseer`, in large rocks for the whole globe). Medium
  looks like Play. High was 48 at first, and that was too gentle to play. [The numbers](../../../packages/hexagonoids-engine/docs/rocks.md#the-rocks-of-the-globe)
  are in the engine's docs.
- **Every gun works everywhere.** Learned pilots then shoot 40 times a minute. Near a person in the arena it is just
  as many, so on the screen nothing changes.
- **Ships are not often on the screen.** A cruising overseer sees one 14, 24 or 33% of the time with 10, 20 or 30
  ships, and 0.2, 0.8 or 1.3 explosions a minute. In the arena with 4 it is 71%, because it keeps them near the
  person. More ships help, and so does the V key, which shows all of the globe up to the horizon. So the app should
  start with 30.
- **10, 30 or 60 ships.** With 30 the world looks sparse from further away: 3 or 4 ships after the first press of V, and 7 after the
  second. 60 give twice as many. Somebody is on the near screen 61% of the time, in place of 40%. It is a harder world:

  | Ships, large rocks | Rocks on screen | Ships on screen | A ship lives | Shot, rock, ship | Points a minute, with rocks |
  | ------------------ | --------------- | --------------- | ------------ | ---------------- | --------------------------- |
  | 30, 32 (Medium)    | 1.3             | 0.46            | 10 s         | 49, 39, 12%      | 3800, 960                   |
  | 60, 45 (Medium)    | 1.7             | 0.81            | 7 s          | 45, 38, 17%      | 4770, 1090                  |
  | 30, 80 (High)      | 3.2             | 0.41            | 7 s          | 27, 64, 8%       | 3710, 1520                  |
  | 60, 112            | 4.6             | 0.84            | 6 s          | 28, 60, 12%      | 4680, 1690                  |

  Pilots after 500 generations, half an hour for each line. With 60 ships a word for the rocks means 1.4 times as much, so that
  nobody starves, but never more than 80: 112 is a swarm.

- **Leaving opens the main menu,** on the row of the overseer, and not its own screen. There is no result to look at, and
  who leaves wants something else. To go on, there is Resume.
- **Other choices change the world that is there.** A new world for each choice would throw away what one has watched.
- **The world stands still while one is away.** It could go on without a picture, but then half of the cores would be busy
  behind the menu.
- **Always the current population.** With Fresh, a world of learned ships would get beginners, and Heroes learn nothing.

## Left out

- **Moments before a death** as training. `copyGame` and `startFromCopy` are ready for that.
- **Rocks have another shape after one comes back.** The place, size and course are the same. The picture picks the shapes, and
  does not keep them.
- **The world is gone when the page closes.** The pilots are saved.

## What it means for the learning

How the pilots live, in three worlds of an hour each, with Medium rocks. They learned for 60 generations in the arena,
where they are measured in the same way:

| World                | A ship lives | In motion | Shot down | A rock | Another ship | Deaths a minute |
| -------------------- | ------------ | --------- | --------- | ------ | ------------ | --------------- |
| Arena with 3         | 24 s         | 84%       | 23%       | 25%    | 53%          | 6               |
| Overseer with 10     | 29 s         | 79%       | 38%       | 52%    | 11%          | 18              |
| Overseer with 20     | 21 s         | 78%       | 46%       | 40%    | 14%          | 48              |
| Overseer with 30     | 17 s         | 75%       | 50%       | 34%    | 16%          | 85              |
| Rule-based, 30 ships | 25 s         | 80%       | 83%       | 11%    | 6%           | 63              |

After 150 generations (one run) it is much the same: 15 s with 30 ships, and 18 s in the arena.

- **Deaths come fast.** With 30 ships somebody dies every 0.7 seconds, and each is away for 4. So with learning on
  death, the populations would hardly ever rest. Six workers make 273 generations a minute, so that is about three for
  each death.
- **They die of rocks more than in the arena,** where they mostly fly into each other. Rule-based pilots seldom hit a
  rock. So there is something to learn here, and moments before a death are the place to look.

## Log

- 2026-12-26: filed. The world is built and measured, without a page. The numbers come from `world.mjs` and `tick.mjs`
  in the project.
- 2026-12-26: the mode is in the app. In Chromium it runs at 60 frames a second with 30 ships, also with the whole globe on
  the screen, while six workers learn: 110 generations in a minute, on a busy machine.
- 2026-12-26: seen from further away, there were too few ships. The first press of the view key shows 15% of the globe, and
  10% of the ships were there. New ships kept away from the overseer, whom they do not see, and none came in on
  the screen. Both rules are gone for the overseer. New ships and rocks grow, so that one sees them come in.
- 2026-12-26: 60 ships in place of 20. In Chromium it holds 60 frames a second at all three distances, with High rocks and while
  two workers learn. The page works 0.6 to 0.8 ms on a frame, and 1.4 ms at most on 99 of 100.
