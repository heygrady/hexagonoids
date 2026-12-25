---
title: What limits hexagonoids training
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Agents play about as well as random buttons, and nobody knows which part of training is at fault. Phase 2 of
[the training project](../../projects/03-hexagonoids-training/README.md) measures it, before anything is built.

## Done when

- [x] Known pilots have a training score, part by part, next to their points in whole games.
- [x] At least 12 runs a side, with the same number of simulated game ticks, say what each of these does: the score,
      the links at the start, sight of far rocks, saved moments against whole games, and NEAT against HyperNEAT.
- [ ] The timed runs in a browser and the three goals, listed in the project under "Still to measure".
- [x] The project says how close that gets to the rule-based pilot, and what to build.

## Log

- 2026-12-25: filed.
- 2026-12-25: measured, with neat 0.7. The score is at fault, and after that the search. With plain points as the
  score and all links from the start, NEAT reaches the rule-based pilot, and a search of the weights alone gets
  more than twice its points. The timed runs in a browser, the three goals and the library's new defaults come
  next. This ticket stays open for them.
