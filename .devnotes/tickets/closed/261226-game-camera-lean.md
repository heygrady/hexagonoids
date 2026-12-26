---
title: The camera leans to show what a fast ship flies into
status: closed
track: game
created: 2026-12-26
updated: 2026-12-26
---

The camera follows the ship late, so a fast ship flies near the edge of the screen. There the player sees the least of
what comes: a quarter of a second up and down, on a screen that is 16 wide and 9 high.

Now the camera leans towards that edge. It stays where it is, follows as before, and only looks less straight down.
How it works is in [how the game is put
together](../../../apps/hexagonoids/docs/structure.md#from-the-engine-to-the-screen).

## How much

`LEAN_STRENGTH` in `frame/lean.ts` is the one number to change. At 1 the edge of the screen gets as far as the
horizon. All of this is for a ship at top speed that has flown straight ahead for five seconds, in a window of 1280 by
720:

| Strength                          | 0 (before)    | **0.5**       | 0.75          | 1             |
| --------------------------------- | ------------- | ------------- | ------------- | ------------- |
| Sees ahead, up or down            | 4.6°, 0.26 s  | 12.7°, 0.70 s | 19.1°, 1.06 s | 35.2°, 1.96 s |
| Sees ahead, to a side             | 9.4°, 0.52 s  | 14.6°, 0.81 s | 18.5°, 1.03 s | 25.9°, 1.44 s |
| Sees behind, up or down           | 20.0°         | 14.3°         | 11.8°         | 9.4°          |
| Leans, up or down                 | 0°            | 10°           | 15°           | 20°           |
| Leans, to a side                  | 0°            | 2.8°          | 4.2°          | 5.6°          |
| Leans at most, in a second        | 0°            | 8°            | 12°           | 16°           |
| The ship is above the middle by   | 65%           | 23%           | 3%            | -17%          |

The last row is a share of the way from the middle to the top edge. In a window of 1920 by 1080 the player saw 0.19 s
ahead up and down, and 0.39 s to a side. With 0.75 it is 0.99 s and 0.89 s.

In ten minutes of flight that turns all the time, a ship at 90% of its top speed or more saw 0.54 s ahead (median). In
the worst 5% it saw 0.24 s or less. With 0.75 that is 0.99 s and 0.51 s. The ship never came nearer to the edge than
before.

## Choices

- **The camera turns about its own place.** To swing it round behind the ship shows less for the same angle: with 15°
  it is 7.6° ahead, and not 19°. And the ship would look different.
- **Up and down more than to the sides.** The lean goes a share of the way to the horizon, and a wide window shows
  most of that way as it is. With 0.75 one sees about a second ahead on every side.
- **It is slow on purpose.** The lean starts at 30% of the top speed. From a standing start it is halfway after 1.4
  seconds, and all there after 3. When the ship turns round it goes through straight down, without a jump.
- **Less lean from further away.** With the whole globe in view there is none, because the horizon is there anyway.
- **The rules see what the player sees.** The engine asks for the view with the lean, so no rock or ship appears in
  it. In three hours of simulated games none did, nor any of 1310 opponents in an hour of the arena. With the old
  answer, 72 rocks did in 36 minutes.

## What it changes in the game

A place that is in view cannot bring a rock in. So more rocks come in from the sides and from behind, and as many as
before from ahead. There are as many rocks around the ship as before. 60 simulated games of three minutes for each
strength, and ± is the margin of error:

| Strength                                       | 0 (before) | 0.5       | 0.75      | 1         |
| ---------------------------------------------- | ---------- | --------- | --------- | --------- |
| Rocks that come in, each minute                | 87         | 106       | 115       | 154       |
| Ships lost each minute, flying blindly        | 3.7 ± 0.3  | 3.1 ± 0.4 | 2.5 ± 0.3 | 2.6 ± 0.4 |
| Ships lost each minute, rule-based pilot       | 0.2 ± 0.1  | 0.3 ± 0.1 | 0.2 ± 0.1 | 0.2 ± 0.1 |

So flying fast gets a little safer, even for a pilot that does not look. That one thrusts for two thirds of the time,
turns now and then, and fires. The rule-based pilot flies little, and for it nothing changes.

## Done when

- [x] The camera leans, smoothly, and a test says how far ahead one sees.
- [x] No rock and no ship appears in view.
- [x] At rest and at low speed the picture is as it was.
- [x] The owner has played it, and has picked the strength: 0.5.

## Log

- 2026-12-26: filed and built, with 0.75. The owner played 0.5, 0.75 and 1, and picked 0.5: "wonderful".
