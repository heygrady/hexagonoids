# How rocks fill the world

In the arcade game of 1979, a rock that leaves the screen comes back on the other side at once, and a
wave ends when its last piece is gone. A globe has no edges. A rock that flies off needs about a
minute to go around, and the screen shows only 3% of it. So in Play the engine makes its own edge. The arena is
the whole globe, and has [rules of its own](#the-rocks-of-the-globe).

The code is `src/features/engine/rock/rockSupply.ts`. `step()` calls it once, at the end of a tick.

## The rules of Play

1. **Rocks live near ships.** A rock is lost when it is more than `ROCK_RANGE` from every ship, flies
   away from the nearest one, and is off screen. A lost rock comes in again, with the same size and
   speed, around the ship with the fewest rocks. At twice that range a rock is lost whichever way it
   flies. That matters when a ship starts again somewhere else on the globe.
2. **Rocks come in from outside.** They start at `ROCK_RANGE`, out of range of the other ships if there
   is such a place, and fly at the ship, give or take `ROCK_AIM_SPREAD`. The app says through the
   `isRockOnScreen` hook what the player can see. A rock that would be in view starts further out.
3. **Each player has waves of their own.** The next one comes when `WAVE_LEFTOVER_ROCKS` or fewer are
   left around the ship. The first brings `WAVE_FIRST_ROCKS` large rocks. Each one after that brings one
   more, up to `WAVE_MOST_ROCKS`.
4. **A crowd of ships is not a crowd of rocks.** No wave comes while the world holds more than one wave
   for each ship. Ships that fly together share the rocks around them.

The rules are the same in the browser and in training. Only the hook differs, because an agent has no
screen.

## The rocks of the globe

[The arena](arena.md) and [the overseer's world](overseer.md) have no waves, and nothing is lost there. Rocks drift all
over the globe, and the engine keeps the amount. The code is `src/features/engine/rock/globeRocks.ts`.

- **`globeRocks` is that amount** on Earth, counted in large rocks. [Another world](worlds.md) has more or less, by its surface. Two medium ones count as a large one, and four small ones
  too. When a large rock's worth is gone, a new one comes in, off screen and away from the ships. So the world is
  never dry, and it can never fill up.
- **A new world starts as it will be after an hour:** all over the globe, with as much rock of each size. Only the 20°
  around the person's ship are free, so that nobody crashes at once.
- **Small pieces are a third of the rock at most** (`GLOBE_SMALL_SHARE`). If there are more, the oldest ones off
  screen are gone. Learned pilots seldom hit small pieces. Without this rule three quarters of all rocks were small
  after a few minutes, and only a few large ones were left on the whole globe.

A place that somebody has cleared stays quiet until others drift in. That makes it busy in places and calm in others.

Here is what a person meets in the arena with 10 learned opponents, in three games of an hour for each line. "On screen" is
within 16° of the ship, and a calm moment is three seconds or more with at most one rock there:

| Large rocks     | The person                 | Rocks on screen | At most one | Eight or more | Calm moments a minute | Between them, median and longest tenth |
| --------------- | -------------------------- | --------------- | ----------- | ------------- | --------------------- | -------------------------------------- |
| 20 (Low)        | hunts                      | 0.8             | 80%         | 0%            | 4.0                   | 3 s, 9 s                               |
| **32 (Medium)** | hunts                      | 1.3             | 64%         | 0%            | 4.3                   | 4 s, 15 s                              |
|                 | stays in one place, shoots | 1.3             | 64%         | 0.1%          | 3.7                   | 5 s, 15 s                              |
|                 | flies at top speed         | 1.5             | 57%         | 0%            | 4.5                   | 7 s, 19 s                              |
| 48              | hunts                      | 1.8             | 49%         | 0.1%          | 3.9                   | 7 s, 23 s                              |
| Play            | hunts                      | 1.4             | 59%         | 0%            | 4.3                   | 4 s, 17 s                              |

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

## The numbers

They are in `src/features/engine/constants.ts`. The waves are for Play, and the globe is for the arena.

| Constant              | Value | A higher value means                                                    |
| --------------------- | ----- | ----------------------------------------------------------------------- |
| `ROCK_RANGE`          | 32°   | rocks are gone for longer, and more of them are out of view             |
| `ROCK_AIM_SPREAD`     | 60°   | more rocks pass by, and fewer fly straight at the ship                  |
| `WAVE_FIRST_ROCKS`    | 3     | a harder start                                                          |
| `WAVE_MOST_ROCKS`     | 12    | a harder end: this is where the climb stops                             |
| `WAVE_LEFTOVER_ROCKS` | 2     | the next wave comes sooner, so there is less of a breath between two    |
| `GLOBE_ROCKS`         | 32    | more rock on the globe of the arena. The app has 20, 32, 80 and 128          |
| `GLOBE_SMALL_SHARE`   | 1/3   | more small pieces there, and fewer large rocks                          |

`ROCK_RANGE` must stay larger than the view. On a 16:9 screen the corners are about 29° from the middle,
and the camera trails behind a fast ship. It also leans ahead then, and shows more in two of the corners. Rocks come in from
other sides in that time. If the range is too small the game still works, but rocks start
further out than it says.

## A game without a supply

Set `state.rockSupply = false` to place every rock yourself. Tests that need an empty world do.

The title screen has no ship. The app calls `spawnWave` and `returnLostRocks` itself, around the place
that the camera looks at.
