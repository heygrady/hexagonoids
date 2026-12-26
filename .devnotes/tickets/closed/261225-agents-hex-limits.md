---
title: What limits hexagonoids training
status: closed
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
- [x] The timed runs in a browser and the three goals have a place in another ticket.
- [x] The project says how close that gets to the rule-based pilot, and what to build.

## Log

- 2026-12-25: filed.
- 2026-12-25: measured, with neat 0.7. The score is at fault, and after that the search. With plain points as the
  score and all links from the start, NEAT reaches the rule-based pilot, and a search of the weights alone gets
  more than twice its points. The timed runs in a browser, the three goals and the library's new defaults come
  next. This ticket stays open for them.
- 2026-12-25: done, and measured again with neat 0.8. What is left goes on in
  [261225-agents-learning-pilots](../open/261225-agents-learning-pilots.md): the timed runs, the goals, and NEAT, CPPN and
  HyperNEAT for the same time. One claim from this morning was wrong: NEAT does not stay behind because it breeds
  from lucky winners.
