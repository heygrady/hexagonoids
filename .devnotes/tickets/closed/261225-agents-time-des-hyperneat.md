---
title: Time DES-HyperNEAT and ES-HyperNEAT again on the tic-tac-toe page
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

The defaults of neat-js 0.8 made both methods much slower, and their settings are being tuned for that. Four generations of
tic-tac-toe with the normal population, 4 threads, on a busy machine:

| Method        | old defaults | neat-js 0.8.0 | neat-js 0.8.1 |
| ------------- | -----------: | ------------: | ------------: |
| ES-HyperNEAT  |  not measured |         50 s |          17 s |
| DES-HyperNEAT |          9 s |  197 to 217 s |          67 s |

NEAT needs about 1.5 seconds. Both stay on the page, slow or not: it is a showcase of all five. The page works while one of
them trains. In a trial with DES-HyperNEAT the first match started at once, 29 games could be played in 45 seconds, the page
was never busy longer than 64 ms, and a switch to NEAT in the middle of a generation took 0.7 seconds. That was on 0.8.0, and
the ten generations of the first training had not ended by then. When they do, the page builds the new opponent and examines
it on its own thread. In Node that took up to 0.5 seconds for DES-HyperNEAT, and under 0.05 to build one of the others.

## Done when

- [x] The repo uses the neat-js with the tuned settings, and both methods are timed again.
- [x] Their strength after 100 generations is in [the project](../../projects/02-tictactoe-training/README.md), and the
      page's sentence about the HyperNEAT methods fits it.

## Log

- 2026-12-25: filed. Both stay on the page.
- 2026-12-25: done, with evolution-session 0.5.0. In Node, with the training that the page uses and 4 workers, a generation of
  DES-HyperNEAT takes 1.0 s, down from 6.7, and one of ES-HyperNEAT 0.85 s, down from 1.5. NEAT takes 0.8. After 100
  generations both lose about 9% of the games against random moves.
