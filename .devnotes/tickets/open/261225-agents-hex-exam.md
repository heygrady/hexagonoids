---
title: An exam for hexagonoids agents
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

The training score does not say how well an agent plays: it once gave random buttons 0.42 and a pilot with three
times the points 0.09. To improve training, something else must judge the result. Phase 1 of
[the training project](../../projects/03-hexagonoids-training/README.md).

## Done when

- [x] One command flies whole games on seeds that training never uses, and reports points with a margin of
      error, time in the air, crashes and the use of the buttons.
- [x] A pilot that presses random buttons flies the same games.
- [ ] The rule-based pilot of the arena does too. It is not on `main` yet. Then it is one more entry in
      `examReferences` in `packages/hexagonoids-demo/src/features/exam/runExam.ts`.

## Log

- 2026-12-25: filed, and `demo exam` built. 100 games give the points within 4 to 10%.
