---
title: Faults found by the physics review
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

A review compared the engine with separate, slower maths over many random cases. Flying, turning, thrust,
shots and circle hits are exact: after an hour of play the error is under a millionth of a degree. It
also found these faults.

- **Crashes near the 180-degree line and the poles.** The app compared the drawn outlines as latitude and
  longitude. Within one degree of the 180-degree line, 62% of near misses of a large rock counted as a
  crash. Within three degrees of a pole it was 42%, and 7% of real crashes were let off.
- **A near miss hides a real crash.** The engine reports only the first rock whose circle touches the
  ship. If the outline check lets that one off, a second rock is not looked at in that tick. The crash
  then comes about 70 ms late, or, in 1 case of 140, never.
- **The crash check uses an old heading.** It turns the ship to where it pointed one frame earlier.
- **Practice in observe mode counts frames, not time.** At 60 frames a second an agent sees half of the
  practice it trained on.
- Some comments and docs no longer match the code, and some constants do nothing.

Things that change the look or the feel of the game are apart, in
[261225-game-physics-feel](../open/261225-game-physics-feel.md).

## Done when

- [x] Each fault has a test that fails without its fix.
- [x] One ship still dies only once in a tick, and training scores the same as before.

## Log

- 2026-12-25: filed after the review.
- 2026-12-25: done, on the `fix/physics-bugs` branch. With the fixes, the outline check agrees with the
  separate maths in all of 195,000 random cases, and all crashes come on time. In training, 4 of 400 games
  went another way. In each, a ship touched a second rock in the tick in which it shot the first, and now
  crashes one tick sooner. Also removed: four engine constants that did nothing, and the app's copies of
  engine numbers that nothing read.
