---
title: Menus, pause, settings and high scores
status: closed
track: game
created: 2026-12-25
updated: 2026-12-25
---

The game had a start screen and an end screen, and nothing between them. The sound hint was always on
screen, and Shift+O and Shift+S opened developer tools. The owner asked for real menus, for Esc to pause,
for a settings screen and for high scores. More game modes come later, so the menu must have room for
them.

How it works: [Screens and menus](../../../apps/hexagonoids/docs/structure.md#screens-and-menus).

## Done when

- [x] The main menu has Play, High scores and Settings.
- [x] Esc pauses the game and opens the menu. Esc again goes on. Nothing moves or sounds in between.
- [x] Sound is on or off for the whole game, in the settings, and the browser remembers it.
- [x] The best 10 scores are kept in the browser, with three initials and a date.
- [x] The developer keys are gone. During play only the score and the lives are on screen.
- [x] The game pauses by itself when the player goes to another window or tab.
- [x] A game that is ended during a pause still counts.
- [x] Nothing is more than one step from the main menu.
- [x] Tests cover the screens, the keys, pause and the list, and it was played in a real browser.

## Log

- 2026-12-25: filed.
- 2026-12-25: the menus are HTML over the canvas, not Babylon meshes, so buttons, touch and screen readers
  work.
- 2026-12-25: one state machine owns the screen, and one function decides who gets each key.
- 2026-12-25: three changes after a first look. The high-score list is now also the game-over screen when a
  score makes it. The pause menu has End game in place of New game, so nobody loses a good score by
  leaving. The game pauses by itself when the player goes away.
- 2026-12-25: the owner played it and found the menus too deep. The rule is now: there is one menu, the
  main menu, and nothing else offers a choice that it already has. When there is only one sensible way to
  go, the game goes there by itself. The game-over screen is gone. A game ends at the main menu, which shows
  the last score.
- 2026-12-25: the owner approved the menus.
- 2026-12-25: moved to Solid 2. The look and the flow did not change. A test now renders observe mode and spawn
  debug too, and fails when Solid reports a mistake in them.
- 2026-12-25: done.
