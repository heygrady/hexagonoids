---
title: Decide what a complete game needs
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

The game can be played from start to finish, but nobody has written down what "finished" means. The owner
decides this. The training gym is part of the question: does it belong in the game, and how?

What is there today:

- **Play:** a main menu, a score, three lives, waves of rocks, pause, settings and high scores
  ([261225-game-menus](../closed/261225-game-menus.md)). Sound effects are in, and wait
  for the release of the audio packages ([261225-game-sound-effects](261225-game-sound-effects.md)). The
  controls are the keyboard only, so the game cannot be played on a phone.
- **Watch:** observe mode shows an agent while it trains. It is for developers. The main menu lists it in
  development builds alone, and it opens at `/mode/observe`.
- **Scenarios:** observe mode can also play saved moments and short exercises, through options in the
  URL. Spawn debug, a tool for developers, is open to everyone at `/mode/spawn-debug`.
- **Recording:** there was a mode to record and play back games. It was removed on 2026-12-24.

## Done when

- [ ] The owner has listed what a complete game needs, and what it does not.
- [ ] The owner has decided where the training gym goes: in the game, on a page of its own, or for
      developers only. That covers watching, scenarios and recording.
- [ ] Each thing on the list has a ticket.

## Log

- 2026-12-25: filed. Waiting on the owner.
- 2026-12-25: the owner decided on the first part. The game needs real menus, pause on Esc, a settings
  screen with sound on or off, and high scores, at least in the player's own browser. All are done in
  [261225-game-menus](../closed/261225-game-menus.md).
- 2026-12-25: the owner wants more game modes later, such as a battle against an AI. That is a stretch
  goal, and it has no ticket yet.
- 2026-12-25: observe mode as it is now is for developers only. It is not the final version of watching
  an agent.
