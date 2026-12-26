---
title: Train the hexagonoids agents again
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

The game has new rules for rocks and turning, and agents get their directions right now. Every agent and
the bank of 1,024 saved moments come from before that. Train once, after the training itself is better:
what the tic-tac-toe study finds comes first.

## Done when

- [ ] Agents are trained under the new rules.
- [ ] The scenario bank is built from them.
- [ ] They are compared with the simple rule-based pilot, which scored three times as much as random play
      under the old rules.

## Log

- 2026-12-25: filed, from [261225-game-rock-population](../closed/261225-game-rock-population.md).
- 2026-12-25: training runs on the released neat-js now
  ([261225-agents-neat-js-release](../closed/261225-agents-neat-js-release.md)), so only the study is left to
  wait for.
- 2026-12-25: neat-js has new defaults, and older networks are refused. The retraining takes them over from
  [261225-agents-neat-js-defaults](../open/261225-agents-neat-js-defaults.md).
- 2026-12-25: cancelled. There is nothing left to train again. The owner decided that the game ships no trained
  agents: they learn from nothing in each visitor's browser. The scenario bank is gone, with the old score. The
  work goes on in [261225-agents-learning-pilots](../open/261225-agents-learning-pilots.md).
