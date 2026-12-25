---
title: Give tic-tac-toe training a start from which it can learn
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Phase 2 of [strong tic-tac-toe agents](../../projects/02-tictactoe-training/README.md), where the numbers are.

The study is done. Two settings hold training back, whatever the score is, and neither needs the new
tournament:

- **All inputs linked to all outputs at the start**, in place of 100 random changes that make about 12 links.
- **One species** in place of eight.

Together they take the page's agents from 14.8% to 7.8% losses against a random mover, with the page's score of
today (12 runs a side, p < 0.001). Leaving out the page's tournament as well, and scoring only against its fixed
opponents, gives 3.0%.

The released neat-js has no option to start with all links. `packages/tictactoe-demo/src/fullStart.ts` adds them.
The next neat-js does it itself, and then that file goes.

## Done when

- [x] Fair comparisons, at least 12 runs a side, say what limits training.
- [x] The page and `train.ts` start with all links and one species, on the released neat-js.
- [x] Runs with the page's real code show the gain too.

## Log

- 2026-12-25: filed, with the study finished. The settings wait for the move to the released neat-js
  ([261225-agents-neat-js-release](261225-agents-neat-js-release.md)), which changes the same files.
- 2026-12-25: done, together with the new tournament. The runs with the finished code are in the project.
