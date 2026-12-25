---
title: Three physics changes that a player can see or feel
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

The physics review found three things that are not what the code or its comments say, but that change the
look or the feel of the game. The owner tuned the feel by hand, so the owner decides on each.

- **Turning depends on the frame rate.** The same 100 ms press turns the ship 8° at 30 frames a second,
  10° at 60 and 11° at 144. Training runs at 30, so agents learn a ship that turns slower than the
  player's.
- **Pieces of a split rock cross each other half of the time.** Each piece is pushed to one side and
  steered to one side, and the two sides are picked separately.
- **Large rocks can appear on screen.** They start on the edge of a box around the ship that lines up with
  north. The camera turns as the ship flies, and trails behind a fast ship, so the box and the screen do
  not match. In the running game, with the ship under thrust, 34 of 100 new rocks were at least partly on
  screen.

Each has its own commit on the `try/physics-feel` branch, so that any of them can be left out.

## Done when

- [ ] The owner has played the branch and decided on each of the three.
- [ ] The ones to keep are on `main`, with their tests.

## Log

- 2026-12-25: filed after the physics review.
