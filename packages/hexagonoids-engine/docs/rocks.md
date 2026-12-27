# How rocks fill the world

In the arcade game of 1979, a rock that leaves the screen comes back on the other side at once, and a wave ends when its last
piece is gone. A globe has no edges. A rock that flies off needs about a minute to go around, and the screen shows only 3% of it.
So here nothing comes in waves, and nothing is lost. Rocks drift all over the globe, and the engine keeps the amount.

The code is `src/features/engine/rock/globeRocks.ts`. `step()` calls `supplyGlobe` once, at the end of a tick. The rules are the
same in the browser and in training. Only the `isRockOnScreen` hook differs, because an agent has no screen.

## The rules

- **`globeRocks` is that amount,** counted in large rocks. Two medium ones count as a large one, and four small ones
  too. When a large rock's worth is gone, a new one comes in, off screen and away from the ships. So the world is
  never dry, and it can never fill up.
- **A new world starts as it will be after an hour:** all over the globe, with as much rock of each size. Only the 20°
  around the person's ship are free, so that nobody crashes at once.
- **Small pieces are a third of the rock at most** (`GLOBE_SMALL_SHARE`). If there are more, the oldest ones off
  screen are gone. Learned pilots seldom hit small pieces. Without this rule three quarters of all rocks were small
  after a few minutes, and only a few large ones were left on the whole globe.

- **Without opponents the amount grows.** See [alone with the rocks](#alone-with-the-rocks).

A place that somebody has cleared stays quiet until others drift in. That makes it busy in places and calm in others.

## With opponents

Here is what a person meets in the arena with 10 learned opponents, in three games of an hour for each line. "On screen" is
within 16° of the ship, and a calm moment is three seconds or more with at most one rock there:

| Large rocks     | The person                 | Rocks on screen | At most one | Eight or more | Calm moments a minute | Between them, median and longest tenth |
| --------------- | -------------------------- | --------------- | ----------- | ------------- | --------------------- | -------------------------------------- |
| 20 (Low)        | hunts                      | 0.8             | 80%         | 0%            | 4.0                   | 3 s, 9 s                               |
| **32 (Medium)** | hunts                      | 1.3             | 64%         | 0%            | 4.3                   | 4 s, 15 s                              |
|                 | stays in one place, shoots | 1.3             | 64%         | 0.1%          | 3.7                   | 5 s, 15 s                              |
|                 | flies at top speed         | 1.5             | 57%         | 0%            | 4.5                   | 7 s, 19 s                              |
| 48              | hunts                      | 1.8             | 49%         | 0.1%          | 3.9                   | 7 s, 23 s                              |
| Waves           | hunts                      | 1.4             | 59%         | 0%            | 4.3                   | 4 s, 17 s                              |

"Waves" was the game before this one: large rocks flew at the ship, three at first and one more in each wave, and the next wave
came when hardly any were left. Medium was chosen to feel like that.

High was 48 at first, and that was too gentle. So this is with 8 opponents, in one game of four hours for each line. A
rule-based pilot flies the person's ship and hunts. "Lives" is how long it keeps its four ships, against pilots after 500 and after
20 generations:

| Large rocks     | Rocks on screen | At most one | Eight or more | Calm moments a minute | Between them, median and longest tenth | Lives       |
| --------------- | --------------- | ----------- | ------------- | --------------------- | -------------------------------------- | ----------- |
| **32 (Medium)** | 1.2             | 66%         | 0%            | 4.8                   | 4 s, 13 s                              | 80 s, 156 s |
| 48              | 1.7             | 52%         | 0.1%          | 3.9                   | 7 s, 22 s                              | 82 s        |
| 64              | 2.3             | 37%         | 0.7%          | 2.8                   | 11 s, 40 s                             | 88 s, 155 s |
| **80 (High)**   | 3.1             | 21%         | 2.2%          | 1.2                   | 36 s, 107 s                            | 69 s, 122 s |
| 96              | 3.7             | 14%         | 4.9%          | 0.6                   | 72 s, 232 s                            | 70 s, 93 s  |

Up to 64, more rocks kill opponents sooner too, and that makes up for them. From 80 on a person lives shorter. At 96 there is
hardly a breath.

People who play well still found High easy, so there is Max. This is with 8 opponents after 300 to 800 generations, and the same
rule-based pilot for the person, in 55 games or more for each line. "Lost at once" is how many ships are gone within three seconds:

| Large rocks    | Rocks on screen | Eight or more | Calm moments a minute | Lives | Lost at once |
| -------------- | --------------- | ------------- | --------------------- | ----- | ------------ |
| **80 (High)**  | 2.9             | 2%            | 1.3                   | 67 s  | 5%           |
| 96             | 3.4             | 4%            | 0.8                   | 63 s  | 5%           |
| 112            | 4.1             | 8%            | 0.5                   | 58 s  | 10%          |
| **128 (Max)**  | 4.7             | 13%           | 0.3                   | 52 s  | 8%           |
| 160            | 5.9             | 27%           | 0.2                   | 46 s  | 16%          |
| 200            | 7.3             | 47%           | 0.1                   | 46 s  | 20%          |

From 160 on, a new ship is often lost before anybody can fly it. That is not hard, but unfair.

With 10 to 30 ships it is the same, give or take a tenth of a rock. The mix of sizes after ten minutes is still there
after an hour. With 60 ships and 45 large rocks there are 1.7 on the screen. With 112 it is a
swarm: 4.6 on the screen, and eight or more for a seventh of the time. Max is that full on purpose, with any number of ships.

## Alone with the rocks

Without opponents nobody else thins the rocks out, and nobody shoots at the person. With a steady amount a good player flies on
for ever. So the globe gets fuller: `rockAmount(state)` is `globeRocks` at the start of a round and grows by `rockGrowth` a minute,
as far as `ALONE_MOST_ROCKS`. While the next round counts down it goes back to the start, and the newest rocks go away off screen.
`startArena` sets `rockGrowth` to `ALONE_ROCK_GROWTH` when it gets no opponents, and to 0 when it gets some.

This is a round of the rule-based pilot with four ships, in 100 games for each line:

| Rocks at first | A round, on average | One in ten is over by | One in ten goes on after | Points |
| -------------- | ------------------- | --------------------- | ------------------------ | ------ |
| 20 (Low)       | 433 s               |                       |                          | 16,300 |
| **32 (Medium)** | 370 s              | 200 s                 | 538 s                    | 15,700 |
| 80 (High)      | 219 s               |                       |                          | 11,500 |
| 128 (Max)      | 140 s               |                       |                          | 6,500  |

- **The game with waves** took 476 s and made 19,300 points. That was one game, and now there are three rounds.
- **On Medium** there is 1.0 rock on the screen in the first half minute, and 1.7 in all. The globe has 94 at the end.
- **The levels differ in where one starts on the same slope,** and not in how fast it climbs. So one number sets the pace.
- **Without any growth** the four levels take 991, 794, 282 and 137 s.
- **160 is where it stops being fair.** Beyond that a new ship is often lost before anybody can fly it: 9% on Max as it is, 12%
  with twice the growth and no limit, and 16% with twelve times the growth.

| `ALONE_ROCK_GROWTH` | Low   | Medium | High  | Max   |
| ------------------- | ----- | ------ | ----- | ----- |
| **10**              | 433 s | 370 s  | 219 s | 140 s |
| 12                  | 385 s | 350 s  | 219 s | 134 s |
| 16                  |       | 309 s  |       |       |
| 32                  |       | 221 s  |       |       |
| 64                  |       | 172 s  |       |       |

`node .devnotes/projects/04-living-world/alone.mjs` measures it again.

## The numbers

They are in `src/features/engine/constants.ts`.

| Constant            | Value | A higher value means                                                |
| ------------------- | ----- | ------------------------------------------------------------------- |
| `GLOBE_ROCKS`       | 32    | more rock on the globe. The app has 20, 32, 80 and 128              |
| `GLOBE_SMALL_SHARE` | 1/3   | more small pieces, and fewer large rocks                            |
| `ALONE_ROCK_GROWTH` | 10    | without opponents a round gets hard sooner. Large rocks a minute    |
| `ALONE_MOST_ROCKS`  | 160   | without opponents it gets harder for longer, and then unfair        |

## A game without a supply

Set `state.rockSupply = false` to place every rock yourself. Tests that need an empty world do.

The title screen has no ship, and rocks all the same. The app sets `globeRocks` and calls `fillGlobe` once, and then every tick
keeps the amount.
